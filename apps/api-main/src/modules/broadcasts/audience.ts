import type { BroadcastAudience } from "@core/shared-types";

export function userAudienceFilter(audience: Exclude<BroadcastAudience, "staff">): Record<string, unknown> {
  const filter: Record<string, unknown> = {
    telegramId: { $type: "number" },
    isBlocked: { $ne: true },
  };
  if (audience === "landlords") filter.listingsCount = { $gt: 0 };
  if (audience === "telegram") filter.source = "telegram";
  return filter;
}

export function staffAudienceFilter(): Record<string, unknown> {
  return {
    telegramId: { $type: "number" },
    disabled: { $ne: true },
  };
}
