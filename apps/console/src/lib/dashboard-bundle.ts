import type {
  AdminDashboardDTO,
  AdminListingCounts,
  BotFunnelAnalyticsDTO,
  DashboardRange,
  MarketplaceAnalyticsDTO,
  TrafficAnalyticsDTO,
} from "@core/shared-types";
import type { HealthBoard } from "@/lib/health-view";
import { readBotFunnel, readDashboard, readHealthBoard, readListingCounts, readMarketplace, readTraffic } from "@/lib/readers";
import { settle, type Loaded } from "@/lib/settle";

export type DashboardBundle = {
  dashboard: AdminDashboardDTO;
  marketplace: Loaded<MarketplaceAnalyticsDTO>;
  traffic: Loaded<TrafficAnalyticsDTO>;
  funnel: Loaded<BotFunnelAnalyticsDTO>;
  health: Loaded<HealthBoard>;
  counts: Loaded<AdminListingCounts>;
};

export async function assembleDashboard(
  range: DashboardRange,
  get: (path: string) => Promise<unknown>,
): Promise<DashboardBundle | null> {
  const dashboard = await settle(() => get(`stats/dashboard?range=${range}`), readDashboard, "Could not load the dashboard");
  if (!dashboard.data) return null;
  const [marketplace, traffic, funnel, health, counts] = await Promise.all([
    settle(() => get(`analytics/marketplace?range=${range}`), readMarketplace, "Could not load marketplace"),
    settle(() => get(`analytics/traffic?range=${range}`), readTraffic, "Could not load visitors"),
    settle(() => get(`analytics/bot-funnel?range=${range}`), readBotFunnel, "Could not load the bot funnel"),
    settle(() => get("health/overview"), readHealthBoard, "Could not load health"),
    settle(() => get("listings?limit=1"), readListingCounts, "Could not load listing counts"),
  ]);
  return { dashboard: dashboard.data, marketplace, traffic, funnel, health, counts };
}
