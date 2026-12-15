/** Cloudflare R2 free-tier limits (confirm in Cloudflare docs; edit here only). */
export const R2_FREE_TIER = {
  storageBytes: 10 * 1024 * 1024 * 1024,
  classAPerMonth: 1_000_000,
  classBPerMonth: 10_000_000,
} as const;
