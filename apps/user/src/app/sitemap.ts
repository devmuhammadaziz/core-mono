import type { MetadataRoute } from "next";
import { SEED_LISTINGS } from "@/lib/mock-data";
import { SITE_URL } from "@/lib/constants";

export default function sitemap(): MetadataRoute.Sitemap {
  const locales = ["ru", "kk", "en"] as const;
  const staticPaths = [
    "",
    "/listings",
    "/favorites",
    "/post",
    "/login",
    "/profile",
    "/landlords",
    "/pricing",
    "/how-it-works",
    "/help",
    "/contact",
    "/about",
    "/terms",
    "/privacy",
  ];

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
    for (const listing of SEED_LISTINGS) {
      entries.push({
        url: `${SITE_URL}/${locale}/listings/${listing.id}`,
        lastModified: new Date(listing.publishedAt),
        changeFrequency: "daily",
        priority: 0.6,
      });
    }
  }
  return entries;
}
