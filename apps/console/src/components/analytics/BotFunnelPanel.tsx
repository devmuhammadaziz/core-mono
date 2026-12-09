import type { BotFunnelAnalyticsDTO } from "@core/shared-types";
import { FunnelBars } from "@/components/analytics/FunnelBars";
import { Panel } from "@/components/console/Panel";
import { formatNumber, formatPercent } from "@/lib/format";
import { titleLabel } from "@/lib/labels";

export function BotFunnelPanel({ data }: { data: BotFunnelAnalyticsDTO }) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Panel title="Bot funnel" description="From /start through a confirmed listing.">
        <FunnelBars steps={data.steps} />
      </Panel>
      <Panel title="Drop-off">
        {data.dropOffByStep.length === 0 ? (
          <p className="text-sm text-muted">No drop-off in this range.</p>
        ) : (
          <ul>
            {data.dropOffByStep.map((row) => (
              <li key={row.step} className="flex items-center justify-between gap-3 border-b border-border py-2.5 text-sm last:border-b-0">
                <span className="text-ink">{titleLabel(row.step)}</span>
                <span className="tabular-nums text-muted">
                  {formatNumber(row.abandoned)} left · {formatPercent(row.entered > 0 ? (row.abandoned / row.entered) * 100 : null)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
