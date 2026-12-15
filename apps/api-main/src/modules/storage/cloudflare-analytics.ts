import { env } from "../../config/env";

type CfResult = {
  available: boolean;
  reason?: string;
  classA?: number;
  classB?: number;
  storageBytes?: number;
  objectCount?: number;
  source: "Cloudflare";
};

let cache: { at: number; value: CfResult } | null = null;

/**
 * Cloudflare GraphQL adaptive groups for R2.
 * Field names verified against Cloudflare GraphQL analytics docs (r2OperationsAdaptiveGroups /
 * r2StorageAdaptiveGroups). Degrades gracefully on failure.
 */
export async function fetchCloudflareR2Analytics(): Promise<CfResult> {
  if (!env.CLOUDFLARE_ANALYTICS_TOKEN || !env.R2_ACCOUNT_ID || !env.R2_BUCKET_NAME) {
    return {
      available: false,
      reason: "CLOUDFLARE_ANALYTICS_TOKEN or account/bucket not set",
      source: "Cloudflare",
    };
  }
  if (cache && Date.now() - cache.at < 5 * 60_000) return cache.value;

  const since = new Date(Date.now() - 24 * 60 * 60_000).toISOString();
  const query = `
    query R2Analytics($accountTag: string!, $bucket: string!, $since: Time!) {
      viewer {
        accounts(filter: { accountTag: $accountTag }) {
          r2OperationsAdaptiveGroups(
            filter: { datetime_geq: $since, bucketName: $bucket }
            limit: 10000
          ) {
            sum { requests }
            dimensions { actionType }
          }
          r2StorageAdaptiveGroups(
            filter: { datetime_geq: $since, bucketName: $bucket }
            limit: 1
            orderBy: [datetime_DESC]
          ) {
            max { payloadSize objectCount }
          }
        }
      }
    }
  `;

  try {
    const res = await fetch("https://api.cloudflare.com/client/v4/graphql", {
      method: "POST",
      headers: {
        authorization: `Bearer ${env.CLOUDFLARE_ANALYTICS_TOKEN}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        query,
        variables: {
          accountTag: env.R2_ACCOUNT_ID,
          bucket: env.R2_BUCKET_NAME,
          since,
        },
      }),
    });
    if (!res.ok) {
      const value: CfResult = {
        available: false,
        reason: `Cloudflare HTTP ${res.status}`,
        source: "Cloudflare",
      };
      cache = { at: Date.now(), value };
      return value;
    }
    const json = (await res.json()) as {
      errors?: Array<{ message: string }>;
      data?: {
        viewer?: {
          accounts?: Array<{
            r2OperationsAdaptiveGroups?: Array<{
              sum?: { requests?: number };
              dimensions?: { actionType?: string };
            }>;
            r2StorageAdaptiveGroups?: Array<{
              max?: { payloadSize?: number; objectCount?: number };
            }>;
          }>;
        };
      };
    };
    if (json.errors?.length) {
      const value: CfResult = {
        available: false,
        reason: json.errors[0]?.message ?? "GraphQL error",
        source: "Cloudflare",
      };
      cache = { at: Date.now(), value };
      return value;
    }

    const account = json.data?.viewer?.accounts?.[0];
    let classA = 0;
    let classB = 0;
    for (const row of account?.r2OperationsAdaptiveGroups ?? []) {
      const action = (row.dimensions?.actionType ?? "").toLowerCase();
      const n = row.sum?.requests ?? 0;
      if (
        action.includes("list") ||
        action.includes("put") ||
        action.includes("delete") ||
        action.includes("copy") ||
        action.includes("create") ||
        action.includes("upload")
      ) {
        classA += n;
      } else {
        classB += n;
      }
    }
    const storage = account?.r2StorageAdaptiveGroups?.[0]?.max;
    const value: CfResult = {
      available: true,
      classA,
      classB,
      storageBytes: storage?.payloadSize ?? 0,
      objectCount: storage?.objectCount ?? 0,
      source: "Cloudflare",
    };
    cache = { at: Date.now(), value };
    return value;
  } catch (error) {
    const value: CfResult = {
      available: false,
      reason: error instanceof Error ? error.message : "Cloudflare analytics unavailable",
      source: "Cloudflare",
    };
    cache = { at: Date.now(), value };
    return value;
  }
}
