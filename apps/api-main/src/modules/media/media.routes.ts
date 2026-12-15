import { Elysia, status, t } from "elysia";
import { requireAdminPlugin } from "../../plugins/require-admin";
import { validationPlugin } from "../../lib/validation";
import { ApiError } from "../../lib/api-error";
import { consumeRateLimit } from "../../lib/rate-limit";
import { env } from "../../config/env";
import { handleRouteError } from "../bot/bot.errors";
import { readCookie, USER_ACCESS_COOKIE } from "../user-auth/user-auth.cookies";
import { getUserFromAccessToken } from "../user-auth/user-auth.service";
import { getStorageStatusFlag, isR2Configured } from "../storage/r2-client";
import { storeListingPhoto } from "./media.service";
import {
  reportBrokenMedia,
  resolveOwnerFromTelegram,
  uploadMediaBytes,
  verifyInternalApiKey,
} from "./media.upload.service";

const strict = { additionalProperties: false } as const;

async function requireUser(request: Request) {
  const token = readCookie(request.headers.get("cookie"), USER_ACCESS_COOKIE);
  if (!token) throw new ApiError(401, "UNAUTHORIZED", "Sign in required");
  const user = await getUserFromAccessToken(token);
  if (!user) throw new ApiError(401, "UNAUTHORIZED", "Sign in required");
  return user;
}

function clientIp(request: Request): string {
  return (
    request.headers.get("cf-connecting-ip") ||
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "unknown"
  );
}

export const publicMediaRoutes = new Elysia({ name: "public-media", normalize: false })
  .use(validationPlugin)
  .get("/api/v1/media/health", () => ({
    data: {
      status: getStorageStatusFlag(),
      configured: isR2Configured(),
    },
  }))
  .post(
    "/api/v1/media/report-broken",
    async ({ body, request }) => {
      try {
        const ip = clientIp(request);
        const limited = consumeRateLimit(`media-report:${ip}`, 30, 60_000);
        if (!limited.allowed) {
          throw new ApiError(429, "RATE_LIMITED", "Too many reports");
        }
        await reportBrokenMedia({
          mediaId: body.mediaId,
          listingId: body.listingId,
          url: body.url,
          ip,
        });
        return { data: { ok: true } };
      } catch (error) {
        return handleRouteError(error);
      }
    },
    {
      body: t.Object(
        {
          mediaId: t.String({ minLength: 8, maxLength: 64 }),
          listingId: t.Optional(t.String({ maxLength: 32 })),
          url: t.Optional(t.String({ maxLength: 500 })),
        },
        strict,
      ),
    },
  )
  .post(
    "/api/v1/media/upload",
    async ({ request, body }) => {
      try {
        if (!isR2Configured()) {
          throw new ApiError(503, "STORAGE_NOT_CONFIGURED", "Cloudflare R2 is not configured");
        }
        const user = await requireUser(request);
        const ip = clientIp(request);
        const limited = consumeRateLimit(`media-upload:${String(user._id)}:${ip}`, 40, 60 * 60_000);
        if (!limited.allowed) {
          throw new ApiError(429, "RATE_LIMITED", "Upload rate limit exceeded");
        }

        const files = Array.isArray(body.files) ? body.files : body.file ? [body.file] : [];
        if (!files.length) throw new ApiError(422, "PHOTOS_REQUIRED", "At least one file is required");
        if (files.length > env.MEDIA_MAX_PER_LISTING) {
          throw new ApiError(422, "TOO_MANY_PHOTOS", `Max ${env.MEDIA_MAX_PER_LISTING} photos`);
        }

        const data = [];
        for (const file of files) {
          const bytes = new Uint8Array(await file.arrayBuffer());
          const record = await uploadMediaBytes({
            ownerUserId: String(user._id),
            source: "web",
            bytes,
          });
          data.push(record);
        }
        return status(201, { data });
      } catch (error) {
        return handleRouteError(error);
      }
    },
    {
      body: t.Object(
        {
          file: t.Optional(t.File({ maxSize: "10m" })),
          files: t.Optional(t.Files({ maxSize: "10m", maxItems: 10 })),
        },
        strict,
      ),
    },
  );

export const internalMediaRoutes = new Elysia({ name: "internal-media", normalize: false })
  .use(validationPlugin)
  .post(
    "/api/v1/internal/media/upload",
    async ({ request, body }) => {
      try {
        if (!verifyInternalApiKey(request.headers.get("x-internal-key"))) {
          throw new ApiError(401, "UNAUTHORIZED", "Invalid internal key");
        }
        if (!isR2Configured()) {
          throw new ApiError(503, "STORAGE_NOT_CONFIGURED", "Cloudflare R2 is not configured");
        }
        let ownerUserId = body.ownerUserId;
        if (!ownerUserId && typeof body.telegramUserId === "number") {
          ownerUserId = await resolveOwnerFromTelegram(body.telegramUserId);
        }
        if (!ownerUserId) {
          throw new ApiError(422, "OWNER_REQUIRED", "ownerUserId or telegramUserId is required");
        }
        const bytes = new Uint8Array(await body.file.arrayBuffer());
        if (body.listingId != null && body.index != null) {
          const { storeListingPhoto } = await import("./media.service");
          const stored = await storeListingPhoto(body.listingId, Number(body.index), body.file);
          return status(201, { data: stored });
        }
        const record = await uploadMediaBytes({
          ownerUserId,
          source: "telegram",
          bytes,
          listingId: body.listingId ?? null,
        });
        return status(201, { data: record });
      } catch (error) {
        return handleRouteError(error);
      }
    },
    {
      body: t.Object(
        {
          file: t.File({ maxSize: "10m" }),
          ownerUserId: t.Optional(t.String({ minLength: 24, maxLength: 24 })),
          telegramUserId: t.Optional(t.Numeric()),
          listingId: t.Optional(t.String({ minLength: 24, maxLength: 24 })),
          index: t.Optional(t.Numeric({ minimum: 0, maximum: 11 })),
        },
        strict,
      ),
    },
  );

/** Kept for bot mirror compatibility during cutover — writes to R2. */
export const botPhotosRoutes = new Elysia({ name: "bot-listing-photos" })
  .use(validationPlugin)
  .post(
    "/listings/:id/photos",
    async ({ params, body }) => {
      try {
        const data = await storeListingPhoto(params.id, Number(body.index), body.file);
        return status(201, { data });
      } catch (error) {
        return handleRouteError(error);
      }
    },
    {
      params: t.Object({ id: t.String({ pattern: "^[a-fA-F0-9]{24}$" }) }),
      body: t.Object(
        {
          file: t.File({ maxSize: "10m" }),
          index: t.Numeric({ minimum: 0, maximum: 11 }),
        },
        strict,
      ),
    },
  );

export const adminMediaRoutes = new Elysia({ prefix: "/api/v1/admin", normalize: false })
  .use(validationPlugin)
  .use(requireAdminPlugin())
  .get("/media/listings/:id/:n", () => {
    throw new ApiError(410, "MEDIA_MOVED", "Use listing photo public URLs from R2");
  });
