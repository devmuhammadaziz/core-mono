"use client";

import type { DashboardBundle } from "@/lib/dashboard-bundle";
import { FunnelBars } from "@/components/analytics/FunnelBars";
import { ChartFrame, DonutChart, LineSeriesChart } from "@/components/console/charts/lazy";
import { HealthDot, type HealthState } from "@/components/console/HealthDot";
import { Panel } from "@/components/console/Panel";
import { formatDateTime, formatNumber, formatTenge } from "@/lib/format";
import { LISTING_STATUSES, LISTING_STATUS_LABEL, titleLabel } from "@/lib/labels";
import { topSlices } from "@/lib/slices";
import Link from "next/link";

function healthState(status: string | undefined): HealthState {
  if (status === "ok" || status === "operational") return "operational";
  if (status === "down") return "down";
  if (status === "degraded") return "degraded";
  return "unknown";
}

export function DashboardCharts({ bundle }: { bundle: DashboardBundle }) {
  const registrations = bundle.dashboard.series.users.map((point) => ({ t: point.date, registrations: point.value }));
  const rent = bundle.marketplace.data?.series.map((point) => ({ t: point.t, rent: point.rent, sale: point.sale })) ?? [];
  const visitors = bundle.traffic.data?.series.map((point) => ({ t: point.t, visitors: point.visitors })) ?? [];
  const counts = bundle.counts.data;
  const slices = counts
    ? topSlices(LISTING_STATUSES.map((status) => ({ name: LISTING_STATUS_LABEL[status], value: counts[status] })))
    : [];
  const districts = bundle.marketplace.data?.byDistrict.slice(0, 8) ?? [];
  const health = bundle.health.data;

  return (
    <>
      <div className="grid gap-4 xl:grid-cols-2">
        <ChartFrame title="Registrations" description="New users in the selected range." empty={registrations.length === 0}>
          <LineSeriesChart rows={registrations} lines={[{ key: "registrations", name: "Registrations", color: "var(--primary)" }]} />
        </ChartFrame>
        <ChartFrame title="Listing status" description={bundle.counts.error ?? "Current inventory, including items outside this range."} empty={!counts || slices.length === 0}>
          <DonutChart slices={slices} />
        </ChartFrame>
        <ChartFrame title="Rent and sale" description={bundle.marketplace.error ?? "New listings by deal type."} empty={rent.length === 0}>
          <LineSeriesChart rows={rent} lines={[{ key: "rent", name: "Rent", color: "var(--primary)" }, { key: "sale", name: "Sale", color: "var(--chart-3)" }]} />
        </ChartFrame>
        <ChartFrame title="Visitors" description={bundle.traffic.error ?? "Unique visitors on the public site."} empty={visitors.length === 0}>
          <LineSeriesChart rows={visitors} lines={[{ key: "visitors", name: "Visitors", color: "var(--chart-2)" }]} />
        </ChartFrame>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Districts" description={bundle.marketplace.error ?? undefined}>
          {districts.length === 0 ? <p className="text-sm text-muted">No district totals in this range.</p> : (
            <ul>
              {districts.map((row) => (
                <li key={row.district} className="flex items-center justify-between gap-3 border-b border-border py-2 text-sm last:border-b-0">
                  <span className="truncate text-ink">{titleLabel(row.district)}</span>
                  <span className="shrink-0 tabular-nums text-muted">{formatNumber(row.count)} · {row.avgPrice === null ? "—" : formatTenge(row.avgPrice)}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="Bot funnel" description={bundle.funnel.error ?? "From /start through a confirmed listing."}>
          <FunnelBars steps={bundle.funnel.data?.steps ?? []} />
        </Panel>
      </div>
      <Panel title="Platform health" action={<Link href="/health" className="text-sm font-semibold text-primary">Open health</Link>}>
        {bundle.health.error ? <p className="text-sm text-danger">{bundle.health.error}</p> : (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <HealthDot state={healthState(health?.state ?? health?.status)} />
            <p className="text-sm text-muted">
              {health ? `${formatNumber(health.openIncidents)} open incidents · checked ${formatDateTime(health.checkedAt)}` : "No sample yet."}
            </p>
          </div>
        )}
      </Panel>
    </>
  );
}
