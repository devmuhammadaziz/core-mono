"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import type { DashboardRange } from "@core/shared-types";
import { DashboardCharts } from "@/components/dashboard/DashboardCharts";
import { ModerationQueue } from "@/components/dashboard/ModerationQueue";
import { KpiCard } from "@/components/console/KpiCard";
import { PageHeader } from "@/components/console/PageHeader";
import { Panel } from "@/components/console/Panel";
import { Select } from "@/components/ui/Select";
import { assembleDashboard, type DashboardBundle } from "@/lib/dashboard-bundle";
import { bffJson } from "@/lib/bff-client";
import { formatDateTime, formatNumber, formatRelative } from "@/lib/format";

const RANGES = [
  { value: "7d", label: "Last 7 days" },
  { value: "30d", label: "Last 30 days" },
  { value: "90d", label: "Last 90 days" },
];

export function DashboardLive({ range, initial }: { range: DashboardRange; initial: DashboardBundle }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ["dashboard", range],
    queryFn: async () => {
      const bundle = await assembleDashboard(range, (path) => bffJson<unknown>(path));
      if (!bundle) throw new Error("Dashboard was not usable");
      return bundle;
    },
    initialData: initial,
    refetchInterval: 30_000,
  });
  const bundle = query.data ?? initial;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Dashboard"
        description="Refreshes every 30 seconds. Times are Asia/Almaty."
        actions={
          <Select
            ariaLabel="Date range"
            value={range}
            options={RANGES}
            onValueChange={(value) => router.push(value === "7d" ? "/" : `/?range=${value}`)}
          />
        }
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 min-[1400px]:grid-cols-6">
        {bundle.dashboard.kpis.map((kpi) => (
          <KpiCard
            key={kpi.key}
            label={kpi.label}
            value={formatNumber(kpi.value)}
            deltaPct={kpi.deltaPct}
            invertDelta={kpi.key === "apiErrors"}
            sparkline={kpi.sparkline}
          />
        ))}
      </div>
      <DashboardCharts bundle={bundle} />
      <div className="grid gap-4 lg:grid-cols-2">
        <ModerationQueue listings={bundle.dashboard.pending} onChanged={() => void queryClient.invalidateQueries({ queryKey: ["dashboard", range] })} />
        <Panel title="Activity">
          {bundle.dashboard.activity.length === 0 ? <p className="text-sm text-muted">No audit events in this window.</p> : (
            <ul>
              {bundle.dashboard.activity.map((event) => (
                <li key={event.id} className="border-b border-border py-3 last:border-b-0">
                  <p className="truncate text-sm font-medium text-ink">{event.action}</p>
                  <p className="text-xs text-muted" title={formatDateTime(event.at)}>{event.actorName} · {formatRelative(event.at)}</p>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}
