import type { AdminDashboardDTO, DashboardKpiDTO, DashboardRange } from "@core/shared-types";
import type { Model } from "mongoose";
import { recentAuditLogs } from "../admin-audit/admin-audit.service";
import { BotListingModel } from "../../models/BotListing";
import { MetricMinuteModel } from "../../models/MetricMinute";
import { UserModel } from "../../models/User";
import { toListingItem } from "./admin-listings.service";
import { dashboardBounds, percentDelta, sparkline, toPoints } from "./dashboard.series";

type Bounds = ReturnType<typeof dashboardBounds>;

function kpi(
  key: string,
  label: string,
  value: number,
  previous: number,
  days: readonly string[],
  counts: ReadonlyMap<string, number>,
): DashboardKpiDTO {
  return {
    key,
    label,
    value,
    previous,
    delta: value - previous,
    deltaPct: percentDelta(value, previous),
    sparkline: sparkline(days, counts),
  };
}

function readGroups(value: unknown): { current: Map<string, number>; currentTotal: number; previousTotal: number } {
  const current = new Map<string, number>();
  let currentTotal = 0;
  let previousTotal = 0;
  if (!Array.isArray(value)) return { current, currentTotal, previousTotal };
  for (const row of value) {
    if (!row || typeof row !== "object") continue;
    const id = (row as { _id?: { day?: unknown; current?: unknown } })._id;
    const n = (row as { n?: unknown }).n;
    if (!id || typeof n !== "number" || typeof id.day !== "string") continue;
    if (id.current === true) {
      current.set(id.day, (current.get(id.day) ?? 0) + n);
      currentTotal += n;
    } else {
      previousTotal += n;
    }
  }
  return { current, currentTotal, previousTotal };
}

async function flow(
  model: Model<unknown>,
  match: Record<string, unknown>,
  dateField: string,
  bounds: Bounds,
): Promise<{ value: number; previous: number; counts: Map<string, number> }> {
  const rows: unknown = await model.aggregate([
    { $match: { ...match, [dateField]: { $gte: bounds.previousFrom, $lt: bounds.to } } },
    {
      $project: {
        day: {
          $dateToString: { format: "%Y-%m-%d", date: `$${dateField}`, timezone: "Asia/Almaty" },
        },
        current: { $gte: [`$${dateField}`, bounds.from] },
      },
    },
    { $group: { _id: { day: "$day", current: "$current" }, n: { $sum: 1 } } },
  ]);
  const parsed = readGroups(rows);
  return { value: parsed.currentTotal, previous: parsed.previousTotal, counts: parsed.current };
}

async function metricFlow(
  bounds: Bounds,
  field: "count" | "errors",
): Promise<{ value: number; previous: number; counts: Map<string, number> }> {
  const rows: unknown = await MetricMinuteModel.aggregate([
    { $match: { minute: { $gte: bounds.previousFrom, $lt: bounds.to } } },
    {
      $project: {
        day: { $dateToString: { format: "%Y-%m-%d", date: "$minute", timezone: "Asia/Almaty" } },
        current: { $gte: ["$minute", bounds.from] },
        n: field === "count" ? "$count" : { $add: ["$c4xx", "$c5xx"] },
      },
    },
    { $group: { _id: { day: "$day", current: "$current" }, n: { $sum: "$n" } } },
  ]);
  const parsed = readGroups(rows);
  return { value: parsed.currentTotal, previous: parsed.previousTotal, counts: parsed.current };
}

export async function getAdminDashboard(range: DashboardRange, now = new Date()): Promise<AdminDashboardDTO> {
  const bounds = dashboardBounds(range, now);
  const activeMatch = {
    status: "ACTIVE",
    deletedAt: null,
    $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }],
  };
  const [users, listings, published, pendingFlow, requests, errors, activeNow, activeBefore, pendingNow, pendingBefore, pendingDocs] =
    await Promise.all([
      flow(UserModel as unknown as Model<unknown>, { telegramId: { $ne: null } }, "createdAt", bounds),
      flow(BotListingModel as unknown as Model<unknown>, { deletedAt: null }, "createdAt", bounds),
      flow(BotListingModel as unknown as Model<unknown>, { deletedAt: null, publishedAt: { $ne: null } }, "publishedAt", bounds),
      flow(BotListingModel as unknown as Model<unknown>, { deletedAt: null, status: "PENDING_REVIEW" }, "createdAt", bounds),
      metricFlow(bounds, "count"),
      metricFlow(bounds, "errors"),
      BotListingModel.countDocuments(activeMatch),
      BotListingModel.countDocuments({ ...activeMatch, publishedAt: { $lt: bounds.from } }),
      BotListingModel.countDocuments({ status: "PENDING_REVIEW", deletedAt: null }),
      BotListingModel.countDocuments({
        status: "PENDING_REVIEW",
        deletedAt: null,
        createdAt: { $lt: bounds.from },
      }),
      BotListingModel.find({ status: "PENDING_REVIEW", deletedAt: null })
        .sort({ createdAt: 1, _id: 1 })
        .limit(5),
    ]);

  const activity = await recentAuditLogs(8);
  return {
    range,
    from: bounds.from.toISOString(),
    to: bounds.to.toISOString(),
    kpis: [
      kpi("users", "New users", users.value, users.previous, bounds.days, users.counts),
      kpi("listings", "New listings", listings.value, listings.previous, bounds.days, listings.counts),
      kpi("activeListings", "Active listings", activeNow, activeBefore, bounds.days, published.counts),
      kpi("pendingReview", "Pending review", pendingNow, pendingBefore, bounds.days, pendingFlow.counts),
      kpi("apiRequests", "API requests", requests.value, requests.previous, bounds.days, requests.counts),
      kpi("apiErrors", "API errors", errors.value, errors.previous, bounds.days, errors.counts),
    ],
    series: {
      users: toPoints(bounds.days, users.counts),
      listings: toPoints(bounds.days, listings.counts),
      requests: toPoints(bounds.days, requests.counts),
    },
    pending: pendingDocs.map(toListingItem),
    activity,
  };
}
