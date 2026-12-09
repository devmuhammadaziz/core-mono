import { formatDeltaPct } from "@/lib/format";
import { cn } from "@/lib/cn";

function Sparkline({ values }: { values: number[] }) {
  if (values.length < 2) return <div className="h-14 w-[120px]" />;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const width = 120;
  const height = 56;
  const step = width / (values.length - 1);
  const d = values
    .map((value, index) => {
      const x = index * step;
      const y = height - ((value - min) / span) * (height - 6) - 3;
      return `${index === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(" ");
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="text-primary" aria-hidden>
      <path d={d} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function KpiCard({
  label,
  value,
  deltaPct,
  invertDelta = false,
  sparkline,
}: {
  label: string;
  value: string;
  deltaPct?: number;
  invertDelta?: boolean;
  sparkline?: number[];
}) {
  const up = (deltaPct ?? 0) > 0;
  const good = invertDelta ? !up : up;
  const tone =
    deltaPct === undefined || deltaPct === 0 ? "bg-canvas text-muted" : good ? "bg-success/10 text-success" : "bg-danger/10 text-danger";

  return (
    <article className="flex min-h-[132px] flex-col justify-between rounded-2xl border border-border bg-surface p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[13px] font-medium text-muted">{label}</p>
          <p className="mt-2 text-[28px] font-bold leading-none tabular-nums tracking-tight text-ink">{value}</p>
        </div>
        {sparkline ? <Sparkline values={sparkline} /> : null}
      </div>
      {deltaPct !== undefined ? (
        <span className={cn("mt-4 inline-flex w-fit rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums", tone)}>
          {formatDeltaPct(deltaPct)} vs previous
        </span>
      ) : null}
    </article>
  );
}
