import { Panel } from "@/components/console/Panel";
import { StatusPill } from "@/components/console/StatusPill";
import { formatDateTime, formatNumber } from "@/lib/format";
import type { BotView } from "@/lib/health-view";

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs text-muted">{label}</p>
      <p className="mt-1 truncate text-sm font-medium text-ink" title={value}>{value}</p>
    </div>
  );
}

export function BotPanel({ bot, lastSeen }: { bot: BotView | null; lastSeen: string | null }) {
  if (!bot) {
    return (
      <Panel title="Telegram bot">
        <p className="text-sm text-muted">No heartbeat yet. Last seen {formatDateTime(lastSeen ?? undefined)}.</p>
      </Panel>
    );
  }
  return (
    <Panel title="Telegram bot" description={`Version ${bot.version} · heartbeat ${formatDateTime(bot.receivedAt)}`}>
      <div className="mb-4 flex flex-wrap gap-2">
        <StatusPill tone={bot.pollingOk ? "success" : "danger"}>{bot.pollingOk ? "Polling" : "Polling stopped"}</StatusPill>
        <StatusPill tone={bot.channelAdmin ? "success" : "danger"}>{bot.channelAdmin ? "Channel admin" : "Not channel admin"}</StatusPill>
        <StatusPill tone={bot.groupOk ? "success" : "pending"}>{bot.groupOk ? "Group ok" : "Group issue"}</StatusPill>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Fact label="Updates / min" value={formatNumber(bot.updatesLastMinute)} />
        <Fact label="Errors / min" value={formatNumber(bot.errorsLastMinute)} />
        <Fact label="API latency" value={`${formatNumber(bot.apiLatencyAvgMs)} ms`} />
        <Fact label="Job queue" value={formatNumber(bot.jobQueueDepth)} />
        <Fact label="Started" value={formatDateTime(bot.startedAt)} />
        <Fact label="Last update" value={formatDateTime(bot.lastUpdateAt ?? undefined)} />
        <Fact label="Storage" value={bot.fsmStorage} />
        <Fact label="Last Telegram error" value={bot.lastTelegramError ?? "None"} />
      </div>
    </Panel>
  );
}
