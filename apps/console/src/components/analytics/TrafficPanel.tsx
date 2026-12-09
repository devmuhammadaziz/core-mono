"use client";

import type { FunnelAnalyticsDTO, TrafficAnalyticsDTO } from "@core/shared-types";
import { FunnelBars } from "@/components/analytics/FunnelBars";
import { RankList } from "@/components/analytics/RankList";
import { ChartFrame, DonutChart, LineSeriesChart } from "@/components/console/charts/lazy";
import { KpiCard } from "@/components/console/KpiCard";
import { Panel } from "@/components/console/Panel";
import { formatNumber } from "@/lib/format";
import { titleLabel } from "@/lib/labels";
import { topSlices } from "@/lib/slices";

export function TrafficPanel({
  traffic,
  funnel,
  axis,
}: {
  traffic: TrafficAnalyticsDTO;
  funnel: FunnelAnalyticsDTO | null;
  axis: "day" | "time";
}) {
  const rows = traffic.series.map((point) => ({ t: point.t, visitors: point.visitors, pageviews: point.pageviews }));
  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 md:grid-cols-2">
        <KpiCard label="Visitors" value={formatNumber(traffic.visitors)} deltaPct={traffic.deltas.visitors ?? undefined} />
        <KpiCard label="Pageviews" value={formatNumber(traffic.pageviews)} deltaPct={traffic.deltas.pageviews ?? undefined} />
      </div>
      <ChartFrame title="Visitors and pageviews" empty={rows.length === 0}>
        <LineSeriesChart
          rows={rows}
          axis={axis}
          lines={[
            { key: "visitors", name: "Visitors", color: "var(--primary)" },
            { key: "pageviews", name: "Pageviews", color: "var(--chart-2)" },
          ]}
        />
      </ChartFrame>
      <div className="grid gap-4 lg:grid-cols-2">
        <RankList title="Top pages" rows={traffic.topPages.map((page) => ({ label: page.path, value: formatNumber(page.pageviews) }))} />
        <RankList title="Referrers" rows={traffic.referrers.map((row) => ({ label: row.referrer || "Direct", value: formatNumber(row.count) }))} />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <ChartFrame title="Devices" empty={traffic.devices.length === 0}>
          <DonutChart slices={topSlices(traffic.devices.map((row) => ({ name: titleLabel(row.device || "Unknown"), value: row.count })))} />
        </ChartFrame>
        <RankList title="Locales" rows={traffic.locales.map((row) => ({ label: row.locale.toUpperCase(), value: formatNumber(row.count) }))} />
      </div>
      <Panel title="Website funnel" description="Listing view through a sent message.">
        {funnel ? <FunnelBars steps={funnel.steps} /> : <p className="text-sm text-muted">Funnel data is unavailable.</p>}
      </Panel>
    </div>
  );
}
