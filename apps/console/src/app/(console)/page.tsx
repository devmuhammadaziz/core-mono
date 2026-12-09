import type { Metadata } from "next";
import type { DashboardRange } from "@core/shared-types";
import { DashboardLive } from "@/components/dashboard/DashboardLive";
import { LoadError } from "@/components/console/LoadError";
import { adminJson } from "@/lib/admin-fetch";
import { ConsoleRequestError, rethrowIfRedirect } from "@/lib/api-error";
import { assembleDashboard } from "@/lib/dashboard-bundle";

export const metadata: Metadata = { title: "Dashboard" };

type PageProps = { searchParams: Promise<{ range?: string }> };

function isRange(value: string | undefined): value is DashboardRange {
  return value === "7d" || value === "30d" || value === "90d";
}

export default async function DashboardPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const range: DashboardRange = isRange(params.range) ? params.range : "7d";
  try {
    const bundle = await assembleDashboard(range, (path) => adminJson<unknown>(path));
    if (!bundle) return <LoadError message="The dashboard response was not usable." />;
    return <DashboardLive key={range} range={range} initial={bundle} />;
  } catch (error) {
    rethrowIfRedirect(error);
    const message = error instanceof ConsoleRequestError ? error.message : "Could not load the dashboard.";
    return <LoadError message={message} />;
  }
}
