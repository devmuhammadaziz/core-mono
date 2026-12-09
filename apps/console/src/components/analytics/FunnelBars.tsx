import { formatNumber, formatPercent } from "@/lib/format";
import { titleLabel } from "@/lib/labels";

export type FunnelRow = {
  name: string;
  events: number;
  visitors: number;
  conversion: number | null;
};

export function FunnelBars({ steps }: { steps: FunnelRow[] }) {
  const max = Math.max(1, ...steps.map((step) => step.visitors));
  if (steps.length === 0) return <p className="text-sm text-muted">No funnel events in this range.</p>;
  return (
    <ol className="flex flex-col gap-3">
      {steps.map((step) => (
        <li key={step.name}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="font-medium text-ink">{titleLabel(step.name)}</span>
            <span className="shrink-0 tabular-nums text-muted">
              {formatNumber(step.visitors)} visitors · {formatNumber(step.events)} events
              {step.conversion === null ? "" : ` · ${formatPercent(step.conversion * 100)}`}
            </span>
          </div>
          <div className="mt-1 h-2 overflow-hidden rounded-full bg-canvas">
            <div className="h-full rounded-full bg-primary" style={{ width: `${(step.visitors / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ol>
  );
}
