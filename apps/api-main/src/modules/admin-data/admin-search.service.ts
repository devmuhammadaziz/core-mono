import type { AdminSearchResult } from "@core/shared-types";
import { ApiError } from "../../lib/api-error";
import { escapeRegex, plainSearch } from "../../lib/search-text";
import { AdminUserModel } from "../../models/AdminUser";
import { BotListingModel } from "../../models/BotListing";
import { BroadcastModel } from "../../models/Broadcast";
import { IncidentModel } from "../../models/Incident";
import { UserModel } from "../../models/User";

const PER_KIND = 5;

export async function adminSearch(raw: string | undefined): Promise<AdminSearchResult[]> {
  const q = plainSearch(raw, 80);
  if (!q) throw new ApiError(400, "INVALID_QUERY", "Query is required");
  const pattern = new RegExp(escapeRegex(q), "i");
  const telegramId = /^[0-9]{4,15}$/.test(q) ? Number(q) : undefined;

  const userOr: Record<string, unknown>[] = [
    { name: pattern },
    { username: pattern },
    { firstName: pattern },
    { lastName: pattern },
  ];
  if (telegramId !== undefined) userOr.push({ telegramId });

  const [users, listings, admins, broadcasts, incidents] = await Promise.all([
    UserModel.find({ $or: userOr })
      .sort({ createdAt: -1 })
      .limit(PER_KIND)
      .select({ name: 1, username: 1, telegramId: 1, listingsCount: 1 })
      .lean(),
    BotListingModel.find({
      deletedAt: null,
      $or: [{ code: pattern }, { address: pattern }, { complex: pattern }],
    })
      .sort({ createdAt: -1 })
      .limit(PER_KIND)
      .select({ code: 1, address: 1, status: 1, city: 1 })
      .lean(),
    AdminUserModel.find({ username: pattern })
      .sort({ createdAt: -1 })
      .limit(PER_KIND)
      .select({ username: 1, role: 1 })
      .lean(),
    BroadcastModel.find({ title: pattern })
      .sort({ createdAt: -1 })
      .limit(PER_KIND)
      .select({ title: 1, status: 1 })
      .lean(),
    IncidentModel.find({ $or: [{ title: pattern }, { summary: pattern }] })
      .sort({ openedAt: -1 })
      .limit(PER_KIND)
      .select({ title: 1, status: 1 })
      .lean(),
  ]);

  const results: AdminSearchResult[] = [];
  for (const user of users) {
    const description = user.telegramId
      ? `telegram · ${user.listingsCount ?? 0} listings`
      : `${user.listingsCount ?? 0} listings`;
    results.push({
      kind: "user",
      id: String(user._id),
      label: user.name,
      description,
      href: `/users/${String(user._id)}`,
    });
  }
  for (const listing of listings) {
    results.push({
      kind: "listing",
      id: String(listing._id),
      label: `${listing.code} · ${listing.address}`,
      description: `${listing.status} · ${listing.city ?? "astana"}`,
      href: `/listings/${String(listing._id)}`,
    });
  }
  for (const admin of admins) {
    results.push({
      kind: "admin",
      id: String(admin._id),
      label: admin.username,
      description: admin.role,
      href: `/admins/${String(admin._id)}`,
    });
  }
  for (const broadcast of broadcasts) {
    results.push({
      kind: "broadcast",
      id: String(broadcast._id),
      label: broadcast.title,
      description: broadcast.status,
      href: `/broadcasts/${String(broadcast._id)}`,
    });
  }
  for (const incident of incidents) {
    results.push({
      kind: "incident",
      id: String(incident._id),
      label: incident.title,
      description: incident.status,
      href: `/incidents/${String(incident._id)}`,
    });
  }
  return results;
}
