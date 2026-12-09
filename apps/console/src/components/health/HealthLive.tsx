"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type { ErrorEventDTO, MetricsOverviewDTO, RouteMetricDTO } from "@core/shared-types";
import { ErrorState } from "@/components/console/ErrorState";
import { QueryTabs } from "@/components/console/QueryTabs";
import { BotPanel } from "@/components/health/BotPanel";
import { ErrorList } from "@/components/health/ErrorList";
import { HostCard } from "@/components/health/HostCard";
import { IncidentList } from "@/components/health/IncidentList";
import { RoutesTable } from "@/components/health/RoutesTable";
import { ServiceGrid } from "@/components/health/ServiceGrid";
import { StatusBanner } from "@/components/health/StatusBanner";
import { TrafficBlock } from "@/components/health/TrafficBlock";
import { messageOf } from "@/lib/api-error";
import { bffJson } from "@/lib/bff-client";
import type { HealthBoard, MetricRange } from "@/lib/health-view";
import { METRIC_RANGES } from "@/lib/health-view";
import { readErrors, readHealthBoard, readMetrics, readRoutes } from "@/lib/readers";

export type HealthInitial = {
  overview: HealthBoard | null;
  metrics: MetricsOverviewDTO | null;
  routes: RouteMetricDTO[] | null;
  errors: ErrorEventDTO[];
};

async function loadOverview(): Promise<{ data: HealthBoard }> {
  const data = readHealthBoard(await bffJson<unknown>("health/overview"));
  if (!data) throw new Error("Health response was not usable");
  return { data };
}

export function HealthLive({ range, initial }: { range: MetricRange; initial: HealthInitial }) {
  const queryClient = useQueryClient();
  const overview = useQuery({
    queryKey: ["health", "overview"],
    queryFn: loadOverview,
    initialData: initial.overview ? { data: initial.overview } : undefined,
    refetchInterval: 15_000,
  });
  const metrics = useQuery({
    queryKey: ["metrics", "overview", range],
    queryFn: async () => {
      const data = readMetrics(await bffJson<unknown>(`metrics/overview?range=${range}`));
      if (!data) throw new Error("Metrics were not usable");
      return data;
    },
    initialData: initial.metrics ?? undefined,
    refetchInterval: 15_000,
  });
  const routes = useQuery({
    queryKey: ["metrics", "routes", range],
    queryFn: async () => {
      const data = readRoutes(await bffJson<unknown>(`metrics/routes?range=${range}`));
      if (!data) throw new Error("Routes were not usable");
      return data;
    },
    initialData: initial.routes ?? undefined,
    refetchInterval: 15_000,
  });
  const errors = useQuery({
    queryKey: ["metrics", "errors"],
    queryFn: async () => {
      const page = readErrors(await bffJson<unknown>("metrics/errors?limit=12"));
      if (!page) throw new Error("Errors were not usable");
      return page.data;
    },
    initialData: initial.errors,
    refetchInterval: 15_000,
  });
  const check = useMutation({
    mutationFn: async () => {
      const data = readHealthBoard(await bffJson<unknown>("health/check-now", { method: "POST" }));
      if (!data) throw new Error("Health check returned an unusable response");
      return data;
    },
    onSuccess: (data) => {
      queryClient.setQueryData(["health", "overview"], { data });
      toast.success("Health check finished");
    },
    onError: (error) => toast.error(messageOf(error, "Health check failed")),
  });

  const board = overview.data?.data;
  return (
    <div className="flex flex-col gap-6">
      <StatusBanner board={board} failed={overview.isError} checking={check.isPending} onCheck={() => check.mutate()} />
      {overview.isError ? <ErrorState message={messageOf(overview.error, "Could not load health")} onRetry={() => void overview.refetch()} /> : null}
      <ServiceGrid services={board?.services ?? []} />
      <div className="grid gap-4 xl:grid-cols-2">
        <BotPanel bot={board?.bot ?? null} lastSeen={board?.botLastSeenAt ?? null} />
        <HostCard host={board?.host ?? null} />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-semibold text-ink">Traffic</h2>
        <QueryTabs
          active={range}
          options={METRIC_RANGES.map((value) => ({ value, label: value }))}
          hrefFor={(value) => (value === "24h" ? "/health" : `/health?range=${value}`)}
        />
      </div>
      {metrics.isError || routes.isError ? (
        <ErrorState message="Traffic metrics could not be loaded." onRetry={() => { void metrics.refetch(); void routes.refetch(); }} />
      ) : metrics.data && routes.data ? (
        <TrafficBlock metrics={metrics.data} routes={routes.data} />
      ) : null}
      {routes.data ? <RoutesTable routes={routes.data} /> : null}
      {errors.isError ? <ErrorState message={messageOf(errors.error, "Could not load errors")} onRetry={() => void errors.refetch()} /> : <ErrorList errors={errors.data ?? []} />}
      <IncidentList incidents={board?.incidents ?? []} />
    </div>
  );
}
