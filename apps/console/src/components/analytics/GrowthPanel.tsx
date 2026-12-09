"use client";

import type { GrowthAnalyticsDTO } from "@core/shared-types";
import { RankList } from "@/components/analytics/RankList";
import { ChartFrame, DonutChart, LineSeriesChart } from "@/components/console/charts/lazy";
import { KpiCard } from "@/components/console/KpiCard";
import { formatNumber } from "@/lib/format";
import { titleLabel } from "@/lib/labels";
import { topSlices } from "@/lib/slices";

export function GrowthPanel({ data, axis }: { data: GrowthAnalyticsDTO; axis: "day" | "time" }) {
  const rows = data.series.map((point) => ({ t: point.t, registrations: point.registrations }));
  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 md:grid-cols-3">
        <KpiCard label="Bot users" value={formatNumber(data.botUsers.total)} />
        <KpiCard label="Active" value={formatNumber(data.botUsers.active)} />
        <KpiCard label="Blocked" value={formatNumber(data.botUsers.blocked)} invertDelta />
      </div>
      <ChartFrame title="Registrations" empty={rows.length === 0}>
        <LineSeriesChart rows={rows} axis={axis} lines={[{ key: "registrations", name: "Registrations", color: "var(--primary)" }]} />
      </ChartFrame>
      <div className="grid gap-4 lg:grid-cols-2">
        <ChartFrame title="Languages" empty={data.languages.length === 0}>
          <DonutChart slices={topSlices(data.languages.map((row) => ({ name: titleLabel(row.language), value: row.count })))} />
        </ChartFrame>
        <RankList title="Sources" rows={data.sources.map((row) => ({ label: titleLabel(row.source), value: formatNumber(row.count) }))} />
      </div>
    </div>
  );
}
