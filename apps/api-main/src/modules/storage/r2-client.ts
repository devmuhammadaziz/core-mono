import {
  DeleteObjectCommand,
  DeleteObjectsCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { env } from "../../config/env";
import { recordR2Op, type R2OpClass } from "./r2-stats";

export type StorageStatus = "operational" | "degraded" | "down" | "not_configured";

let client: S3Client | null = null;

export function isR2Configured(): boolean {
  return Boolean(
    env.R2_ACCOUNT_ID &&
      env.R2_ACCESS_KEY_ID &&
      env.R2_SECRET_ACCESS_KEY &&
      env.R2_BUCKET_NAME &&
      env.R2_ENDPOINT &&
      env.R2_PUBLIC_URL,
  );
}

export function getStorageStatusFlag(): StorageStatus {
  return isR2Configured() ? "operational" : "not_configured";
}

function getClient(): S3Client {
  if (!isR2Configured()) {
    throw new Error("STORAGE_NOT_CONFIGURED");
  }
  if (!client) {
    client = new S3Client({
      region: "auto",
      endpoint: env.R2_ENDPOINT,
      credentials: {
        accessKeyId: env.R2_ACCESS_KEY_ID!,
        secretAccessKey: env.R2_SECRET_ACCESS_KEY!,
      },
      forcePathStyle: false,
    });
  }
  return client;
}

export function publicUrlForKey(key: string): string {
  const base = (env.R2_PUBLIC_URL ?? "").replace(/\/$/, "");
  return `${base}/${key.replace(/^\//, "")}`;
}

async function instrumented<T>(
  op: string,
  opClass: R2OpClass,
  key: string | undefined,
  fn: () => Promise<T>,
  bytes?: number,
): Promise<T> {
  const started = Date.now();
  try {
    const result = await fn();
    recordR2Op({
      op,
      class: opClass,
      ok: true,
      latencyMs: Date.now() - started,
      bytes,
      key,
    });
    return result;
  } catch (error) {
    recordR2Op({
      op,
      class: opClass,
      ok: false,
      latencyMs: Date.now() - started,
      key,
      error: error instanceof Error ? error.message : "error",
    });
    throw error;
  }
}

export async function putObject(input: {
  key: string;
  body: Buffer | Uint8Array;
  contentType: string;
  cacheControl?: string;
}): Promise<void> {
  const body = Buffer.from(input.body);
  await instrumented("PutObject", "A", input.key, async () => {
    await getClient().send(
      new PutObjectCommand({
        Bucket: env.R2_BUCKET_NAME,
        Key: input.key,
        Body: body,
        ContentType: input.contentType,
        CacheControl: input.cacheControl ?? "public, max-age=31536000, immutable",
      }),
    );
  }, body.byteLength);
}

export async function deleteObject(key: string): Promise<void> {
  await instrumented("DeleteObject", "A", key, async () => {
    await getClient().send(
      new DeleteObjectCommand({
        Bucket: env.R2_BUCKET_NAME,
        Key: key,
      }),
    );
  });
}

export async function deleteObjects(keys: string[]): Promise<void> {
  const unique = [...new Set(keys.filter(Boolean))];
  for (let i = 0; i < unique.length; i += 1000) {
    const chunk = unique.slice(i, i + 1000);
    await instrumented("DeleteObjects", "A", chunk[0], async () => {
      await getClient().send(
        new DeleteObjectsCommand({
          Bucket: env.R2_BUCKET_NAME,
          Delete: {
            Objects: chunk.map((Key) => ({ Key })),
            Quiet: true,
          },
        }),
      );
    });
  }
}

export async function headObject(key: string): Promise<{ contentType?: string; contentLength?: number } | null> {
  try {
    const out = await instrumented("HeadObject", "B", key, async () =>
      getClient().send(
        new HeadObjectCommand({
          Bucket: env.R2_BUCKET_NAME,
          Key: key,
        }),
      ),
    );
    return {
      contentType: out.ContentType,
      contentLength: out.ContentLength,
    };
  } catch {
    return null;
  }
}

export async function getObjectBytes(key: string): Promise<Uint8Array | null> {
  try {
    const out = await instrumented("GetObject", "B", key, async () =>
      getClient().send(
        new GetObjectCommand({
          Bucket: env.R2_BUCKET_NAME,
          Key: key,
        }),
      ),
    );
    if (!out.Body) return null;
    const bytes = await out.Body.transformToByteArray();
    return bytes;
  } catch {
    return null;
  }
}

export async function presignGet(key: string, expiresInSeconds = 15 * 60): Promise<string> {
  if (key.startsWith("listings/") || key.startsWith("avatars/")) {
    throw new Error("PUBLIC_KEY_NOT_PRESIGNED");
  }
  if (!key.startsWith("private/")) {
    throw new Error("INVALID_PRIVATE_KEY");
  }
  return instrumented("PresignGet", "B", key, async () =>
    getSignedUrl(
      getClient(),
      new GetObjectCommand({
        Bucket: env.R2_BUCKET_NAME,
        Key: key,
      }),
      { expiresIn: expiresInSeconds },
    ),
  );
}

export async function healthProbe(): Promise<{
  ok: boolean;
  putMs: number;
  getMs: number;
  deleteMs: number;
  publicMs: number | null;
  error?: string;
}> {
  if (!isR2Configured()) {
    return { ok: false, putMs: 0, getMs: 0, deleteMs: 0, publicMs: null, error: "not_configured" };
  }
  const key = `_health/probe-${Date.now()}.txt`;
  const body = Buffer.from(`jayla-health ${new Date().toISOString()}`, "utf8");
  let putMs = 0;
  let getMs = 0;
  let deleteMs = 0;
  let publicMs: number | null = null;
  try {
    let t0 = Date.now();
    await putObject({ key, body, contentType: "text/plain", cacheControl: "no-store" });
    putMs = Date.now() - t0;

    t0 = Date.now();
    const got = await getObjectBytes(key);
    getMs = Date.now() - t0;
    if (!got) throw new Error("probe get empty");

    t0 = Date.now();
    await deleteObject(key);
    deleteMs = Date.now() - t0;

    const sampleUrl = `${env.R2_PUBLIC_URL}/`;
    t0 = Date.now();
    try {
      const res = await fetch(sampleUrl, { method: "HEAD" });
      publicMs = Date.now() - t0;
      void res;
    } catch {
      publicMs = Date.now() - t0;
    }

    return { ok: true, putMs, getMs, deleteMs, publicMs };
  } catch (error) {
    return {
      ok: false,
      putMs,
      getMs,
      deleteMs,
      publicMs,
      error: error instanceof Error ? error.message : "probe_failed",
    };
  }
}
