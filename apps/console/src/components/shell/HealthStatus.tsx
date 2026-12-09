"use client";

import { useQuery } from "@tanstack/react-query";
import type { HealthOverviewDTO } from "@core/shared-types";
import { bffJson } from "@/lib/bff-client";
import { HealthDot, type HealthState } from "@/components/console/HealthDot";

function stateFrom(status: HealthOverviewDTO["status"] | undefined): HealthState {
  if (status === "ok") return "operational";
  if (status === "degraded") return "degraded";
  if (status === "down") return "down";
  return "unknown";
}

export function HealthStatus() {
  const query = useQuery({
    queryKey: ["health", "overview"],
    queryFn: () => bffJson<{ data: HealthOverviewDTO }>("health/overview"),
    refetchInterval: 20_000,
  });

  if (query.isLoading) return <HealthDot state="unknown" label="Checking" />;
  if (query.isError) return <HealthDot state="down" label="Unreachable" />;
  return <HealthDot state={stateFrom(query.data?.data.status)} />;
}
