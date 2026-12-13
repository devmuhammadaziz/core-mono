import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/constants";
import { apiBase } from "@/lib/api-client";

type ListingRow = { id?: string; publishedAt?: string; createdAt?: string };

async function listingIds(): Promise<Array<{ id: string; lastModified: Date }>> {
  try {
    const response = await fetch(`${apiBase()}/api/v1/listings?limit=24&sort=newest`, {
      next: { revalidate: 3600 },
    });
    if (!response.ok) return [];
    const payload = (await response.json()) as { data?: ListingRow[] };
    if (!Array.isArray(payload.data)) return [];
    return payload.data.flatMap((row) => {
      if (typeof row.id !== "string") return [];
      const stamp = row.publishedAt ?? row.createdAt;
      return [{ id: row.id, lastModified: stamp ? new Date(stamp) : new Date() }];
    });
  } catch {
    return [];
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const locales = ["ru", "kk", "en"] as const;
  const staticPaths = [
    "",
    "/listings",
    "/favorites",
    "/post",
    "/login",
    "/dashboard",
    "/landlords",
    "/pricing",
    "/how-it-works",
    "/help",
    "/contact",
    "/about",
    "/terms",
    "/privacy",
  ];

  const listings = await listingIds();
  const entries: MetadataRoute.Sitemap = [];
  for (const locale of locales) {
    for (const path of staticPaths) {
      entries.push({
        url: `${SITE_URL}/${locale}${path}`,
        lastModified: new Date(),
        changeFrequency: path === "" || path === "/listings" ? "hourly" : "weekly",
        priority: path === "" ? 1 : 0.7,
      });
    }
    for (const listing of listings) {
      entries.push({
        url: `${SITE_URL}/${locale}/listings/${listing.id}`,
        lastModified: listing.lastModified,
        changeFrequency: "daily",
        priority: 0.6,
      });
    }
  }
  return entries;
}
