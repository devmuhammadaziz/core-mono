"use client";

import type { MetricsOverviewDTO, RouteMetricDTO } from "@core/shared-types";
import { KpiCard } from "@/components/console/KpiCard";
import { BarSeriesChart, ChartFrame, DonutChart } from "@/components/console/charts/lazy";
import { formatNumber, formatPercent } from "@/lib/format";
import { titleLabel } from "@/lib/labels";
import { topSlices } from "@/lib/slices";

export function TrafficBlock({
  metrics,
  routes,
}: {
  metrics: MetricsOverviewDTO;
  routes: RouteMetricDTO[];
}) {
  const byKind = topSlices(
    [...routes.reduce((map, route) => map.set(route.kind, (map.get(route.kind) ?? 0) + route.requests), new Map<string, number>())].map(
      ([name, value]) => ({ name: titleLabel(name), value }),
    ),
  );
  const latency = [
    { label: "p50", value: metrics.latencyMs.p50 },
    { label: "p95", value: metrics.latencyMs.p95 },
    { label: "p99", value: metrics.latencyMs.p99 },
  ];
  const volume = [
    { label: "Requests", value: metrics.requests },
    { label: "Errors", value: metrics.errors },
  ];

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Requests" value={formatNumber(metrics.requests)} />
        <KpiCard label="Errors" value={formatNumber(metrics.errors)} />
        <KpiCard label="Error rate" value={formatPercent(metrics.errorRate)} />
        <KpiCard label="p95 latency" value={`${formatNumber(metrics.latencyMs.p95)} ms`} />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <ChartFrame title="Request volume" description="Totals from /metrics/overview." empty={metrics.requests === 0 && metrics.errors === 0}>
          <BarSeriesChart rows={volume} />
        </ChartFrame>
        <ChartFrame title="Latency" description="p50, p95, and p99 in milliseconds." empty={latency.every((row) => row.value === 0)}>
          <BarSeriesChart rows={latency} color="var(--chart-3)" />
        </ChartFrame>
      </div>
      <ChartFrame title="Traffic by client" description="Requests grouped from route metrics." height={240} empty={byKind.length === 0}>
        <DonutChart slices={byKind} />
      </ChartFrame>
    </div>
  );
}
