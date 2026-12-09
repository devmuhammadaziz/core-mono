import type { VitalName, VitalsAnalyticsDTO } from "@core/shared-types";
import { Panel } from "@/components/console/Panel";
import { formatNumber } from "@/lib/format";

function formatVital(name: VitalName, value: number | null): string {
  if (value === null) return "—";
  if (name === "CLS") return value.toFixed(3);
  return `${formatNumber(Math.round(value))} ms`;
}

export function VitalsPanel({ data }: { data: VitalsAnalyticsDTO }) {
  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {data.metrics.map((metric) => {
          const total = metric.ratings.good + metric.ratings["needs-improvement"] + metric.ratings.poor;
          return (
            <article key={metric.name} className="rounded-2xl border border-border bg-surface p-5">
              <p className="text-[13px] text-muted">{metric.name}</p>
              <p className="mt-2 text-[28px] font-bold tabular-nums text-ink">{formatVital(metric.name, metric.p75)}</p>
              <p className="mt-1 text-xs text-muted">{formatNumber(metric.samples)} samples · p75</p>
              <div className="mt-4 flex h-2 overflow-hidden rounded-full bg-canvas">
                {total > 0 ? (
                  <>
                    <span className="bg-success" style={{ width: `${(metric.ratings.good / total) * 100}%` }} />
                    <span className="bg-warning" style={{ width: `${(metric.ratings["needs-improvement"] / total) * 100}%` }} />
                    <span className="bg-danger" style={{ width: `${(metric.ratings.poor / total) * 100}%` }} />
                  </>
                ) : null}
              </div>
            </article>
          );
        })}
      </div>
      <Panel title="Slowest pages">
        {data.worstPages.length === 0 ? (
          <p className="text-sm text-muted">No vital samples in this range.</p>
        ) : (
          <ul>
            {data.worstPages.map((page) => (
              <li key={`${page.path}:${page.metric}`} className="flex items-center justify-between gap-3 border-b border-border py-2.5 text-sm last:border-b-0">
                <span className="truncate text-ink" title={page.path}>{page.path}</span>
                <span className="shrink-0 tabular-nums text-muted">
                  {page.metric} {formatVital(page.metric, page.p75)} · {formatNumber(page.samples)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
