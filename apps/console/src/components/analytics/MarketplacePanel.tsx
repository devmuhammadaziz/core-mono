"use client";

import type { MarketplaceAnalyticsDTO } from "@core/shared-types";
import { RankList } from "@/components/analytics/RankList";
import { ChartFrame, DonutChart, LineSeriesChart } from "@/components/console/charts/lazy";
import { formatNumber, formatTenge } from "@/lib/format";
import { titleLabel } from "@/lib/labels";
import { topSlices } from "@/lib/slices";

export function MarketplacePanel({ data, axis }: { data: MarketplaceAnalyticsDTO; axis: "day" | "time" }) {
  const rows = data.series.map((point) => ({ t: point.t, rent: point.rent, sale: point.sale }));
  return (
    <div className="flex flex-col gap-4">
      <ChartFrame title="Rent and sale" description="New listings in the selected range." empty={rows.length === 0}>
        <LineSeriesChart
          rows={rows}
          axis={axis}
          lines={[
            { key: "rent", name: "Rent", color: "var(--primary)" },
            { key: "sale", name: "Sale", color: "var(--chart-3)" },
          ]}
        />
      </ChartFrame>
      <div className="grid gap-4 lg:grid-cols-2">
        <ChartFrame title="Property type" empty={data.byPropertyType.length === 0}>
          <DonutChart slices={topSlices(data.byPropertyType.map((row) => ({ name: titleLabel(row.propertyType), value: row.count })))} />
        </ChartFrame>
        <RankList
          title="Districts"
          rows={data.byDistrict.slice(0, 8).map((row) => ({
            label: titleLabel(row.district),
            value: `${formatNumber(row.count)} · ${row.avgPrice === null ? "—" : formatTenge(row.avgPrice)}`,
          }))}
        />
      </div>
    </div>
  );
}
