"use client";

import dynamic from "next/dynamic";
import type { ReactNode } from "react";
import { Skeleton } from "@/components/ui/Skeleton";

function ChartSkeleton() {
  return <Skeleton className="h-full w-full" />;
}

export const LineSeriesChart = dynamic(
  () => import("@/components/console/charts/LineSeriesChart").then((mod) => mod.LineSeriesChart),
  { ssr: false, loading: ChartSkeleton },
);

export const DonutChart = dynamic(
  () => import("@/components/console/charts/DonutChart").then((mod) => mod.DonutChart),
  { ssr: false, loading: ChartSkeleton },
);

export const BarSeriesChart = dynamic(
  () => import("@/components/console/charts/BarSeriesChart").then((mod) => mod.BarSeriesChart),
  { ssr: false, loading: ChartSkeleton },
);

export function ChartFrame({
  title,
  description,
  height = 240,
  empty,
  children,
}: {
  title: string;
  description?: string;
  height?: 240 | 320;
  empty?: boolean;
  children: ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-border bg-surface p-5">
      <h2 className="text-base font-semibold text-ink">{title}</h2>
      {description ? <p className="mt-1 text-sm text-muted">{description}</p> : null}
      <div className="mt-4" style={{ height }}>
        {empty ? (
          <p className="flex h-full items-center justify-center text-sm text-muted">No series for this range yet.</p>
        ) : (
          children
        )}
      </div>
    </section>
  );
}
