import type { Metadata } from "next";
import { HealthLive, type HealthInitial } from "@/components/health/HealthLive";
import { PageHeader } from "@/components/console/PageHeader";
import { adminJson } from "@/lib/admin-fetch";
import { rethrowIfRedirect } from "@/lib/api-error";
import { isMetricRange, type MetricRange } from "@/lib/health-view";
import { readErrors, readHealthBoard, readMetrics, readRoutes } from "@/lib/readers";
import { settle } from "@/lib/settle";

export const metadata: Metadata = { title: "Health" };

type PageProps = { searchParams: Promise<{ range?: string }> };

export default async function HealthPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const range: MetricRange = isMetricRange(params.range) ? params.range : "24h";
  let initial: HealthInitial = { overview: null, metrics: null, routes: null, errors: [] };
  try {
    const [overview, metrics, routes, errors] = await Promise.all([
      settle(() => adminJson<unknown>("health/overview"), readHealthBoard, "Could not load health"),
      settle(() => adminJson<unknown>(`metrics/overview?range=${range}`), readMetrics, "Could not load metrics"),
      settle(() => adminJson<unknown>(`metrics/routes?range=${range}`), readRoutes, "Could not load routes"),
      settle(() => adminJson<unknown>("metrics/errors?limit=12"), readErrors, "Could not load errors"),
    ]);
    initial = {
      overview: overview.data,
      metrics: metrics.data,
      routes: routes.data,
      errors: errors.data?.data ?? [],
    };
  } catch (error) {
    rethrowIfRedirect(error);
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Health" description="Service status, bot heartbeat, traffic, and incidents. Refreshes every 15 seconds." />
      <HealthLive key={range} range={range} initial={initial} />
    </div>
  );
}
