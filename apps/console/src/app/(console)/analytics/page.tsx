import type { Metadata } from "next";
import type { AnalyticsRange } from "@core/shared-types";
import { BotFunnelPanel } from "@/components/analytics/BotFunnelPanel";
import { GrowthPanel } from "@/components/analytics/GrowthPanel";
import { MarketplacePanel } from "@/components/analytics/MarketplacePanel";
import { TrafficPanel } from "@/components/analytics/TrafficPanel";
import { VitalsPanel } from "@/components/analytics/VitalsPanel";
import { LoadError } from "@/components/console/LoadError";
import { PageHeader } from "@/components/console/PageHeader";
import { QueryTabs } from "@/components/console/QueryTabs";
import { adminJson } from "@/lib/admin-fetch";
import { ConsoleRequestError, rethrowIfRedirect } from "@/lib/api-error";
import { readBotFunnel, readFunnel, readGrowth, readMarketplace, readTraffic, readVitals } from "@/lib/readers";

export const metadata: Metadata = { title: "Analytics" };

const TABS = [
  { value: "traffic", label: "Traffic" },
  { value: "marketplace", label: "Marketplace" },
  { value: "bot", label: "Bot funnel" },
  { value: "web", label: "Web performance" },
  { value: "growth", label: "Growth" },
] as const;

const RANGES: AnalyticsRange[] = ["1h", "6h", "24h", "7d", "30d", "90d"];

type Tab = (typeof TABS)[number]["value"];
type PageProps = { searchParams: Promise<{ tab?: string; range?: string }> };

function isTab(value: string | undefined): value is Tab {
  return TABS.some((tab) => tab.value === value);
}

function isRange(value: string | undefined): value is AnalyticsRange {
  return RANGES.some((range) => range === value);
}

function href(tab: Tab, range: AnalyticsRange, next: { tab?: Tab; range?: AnalyticsRange }): string {
  const resolvedTab = next.tab ?? tab;
  const resolvedRange = next.range ?? range;
  const params = new URLSearchParams();
  if (resolvedTab !== "traffic") params.set("tab", resolvedTab);
  if (resolvedRange !== "7d") params.set("range", resolvedRange);
  const qs = params.toString();
  return qs ? `/analytics?${qs}` : "/analytics";
}

export default async function AnalyticsPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const tab: Tab = isTab(params.tab) ? params.tab : "traffic";
  const range: AnalyticsRange = isRange(params.range) ? params.range : "7d";
  const axis = range === "1h" || range === "6h" || range === "24h" ? "time" : "day";

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Analytics" description="Traffic, marketplace, bot, vitals, and growth from the admin API." />
      <QueryTabs active={tab} options={[...TABS]} hrefFor={(value) => href(tab, range, { tab: value as Tab })} />
      <QueryTabs active={range} options={RANGES.map((value) => ({ value, label: value }))} hrefFor={(value) => href(tab, range, { range: value as AnalyticsRange })} />
      <AnalyticsBody tab={tab} range={range} axis={axis} />
    </div>
  );
}

async function AnalyticsBody({ tab, range, axis }: { tab: Tab; range: AnalyticsRange; axis: "day" | "time" }) {
  try {
    if (tab === "traffic") {
      const [trafficResult, funnelResult] = await Promise.all([
        adminJson<unknown>(`analytics/traffic?range=${range}`),
        adminJson<unknown>(`analytics/funnel?range=${range}`).catch((error) => {
          rethrowIfRedirect(error);
          return null;
        }),
      ]);
      const traffic = readTraffic(trafficResult);
      if (!traffic) return <LoadError message="Traffic analytics were not usable." />;
      return <TrafficPanel traffic={traffic} funnel={funnelResult ? readFunnel(funnelResult) : null} axis={axis} />;
    }
    if (tab === "marketplace") {
      const data = readMarketplace(await adminJson<unknown>(`analytics/marketplace?range=${range}`));
      return data ? <MarketplacePanel data={data} axis={axis} /> : <LoadError message="Marketplace analytics were not usable." />;
    }
    if (tab === "bot") {
      const data = readBotFunnel(await adminJson<unknown>(`analytics/bot-funnel?range=${range}`));
      return data ? <BotFunnelPanel data={data} /> : <LoadError message="Bot funnel was not usable." />;
    }
    if (tab === "web") {
      const data = readVitals(await adminJson<unknown>(`analytics/vitals?range=${range}`));
      return data ? <VitalsPanel data={data} /> : <LoadError message="Web vitals were not usable." />;
    }
    const data = readGrowth(await adminJson<unknown>(`analytics/growth?range=${range}`));
    return data ? <GrowthPanel data={data} axis={axis} /> : <LoadError message="Growth analytics were not usable." />;
  } catch (error) {
    rethrowIfRedirect(error);
    const message = error instanceof ConsoleRequestError ? error.message : "Could not load analytics.";
    return <LoadError message={message} />;
  }
}
