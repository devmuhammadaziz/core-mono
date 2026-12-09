import type { RouteMetricDTO } from "@core/shared-types";
import { Panel } from "@/components/console/Panel";
import { formatNumber } from "@/lib/format";
import { titleLabel } from "@/lib/labels";

export function RoutesTable({ routes }: { routes: RouteMetricDTO[] }) {
  const rows = [...routes].sort((a, b) => b.requests - a.requests).slice(0, 12);
  return (
    <Panel title="Top routes" description="Highest request volume in the selected range.">
      {rows.length === 0 ? (
        <p className="text-sm text-muted">No route samples in this range.</p>
      ) : (
        <div className="overflow-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="text-xs uppercase tracking-wide text-muted">
              <tr>
                {["Method", "Route", "Kind", "Requests", "4xx", "5xx", "p95"].map((label) => (
                  <th key={label} className="h-10 pr-4 font-semibold">{label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((route) => (
                <tr key={`${route.method}:${route.route}:${route.kind}`} className="h-[var(--table-row)] border-t border-border">
                  <td className="pr-4 font-medium">{route.method}</td>
                  <td className="max-w-[280px] truncate pr-4" title={route.route}>{route.route}</td>
                  <td className="pr-4">{titleLabel(route.kind)}</td>
                  <td className="pr-4 tabular-nums">{formatNumber(route.requests)}</td>
                  <td className="pr-4 tabular-nums">{formatNumber(route.c4xx)}</td>
                  <td className="pr-4 tabular-nums">{formatNumber(route.c5xx)}</td>
                  <td className="tabular-nums">{formatNumber(route.latencyMs.p95)} ms</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}
