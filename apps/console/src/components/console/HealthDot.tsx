import { cn } from "@/lib/cn";

export type HealthState = "operational" | "degraded" | "down" | "unknown";

const DOT: Record<HealthState, string> = {
  operational: "bg-success",
  degraded: "bg-warning",
  down: "bg-danger",
  unknown: "bg-muted",
};

const LABEL: Record<HealthState, string> = {
  operational: "Operational",
  degraded: "Degraded",
  down: "Down",
  unknown: "Unknown",
};

export function HealthDot({ state, label }: { state: HealthState; label?: string }) {
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap text-sm font-medium text-ink">
      <span className={cn("size-2 rounded-full", DOT[state])} aria-hidden />
      {label ?? LABEL[state]}
    </span>
  );
}
