import { BOT_STALE_MS } from "./health.constants";
import {
  classifyAccess,
  classifyTelegramApi,
  classifyTelegramBot,
  clipLine,
} from "./health.rules";
import type { HeartbeatSnapshot, ServiceSample } from "./health.types";

export function botServiceSamples(heartbeat: HeartbeatSnapshot | null, now: number): ServiceSample[] {
  const age = heartbeatAge(heartbeat, now);
  const errorAge = errorAgeMs(heartbeat, now);
  const botLevel = classifyTelegramBot({
    heartbeatAgeMs: age,
    pollingOk: heartbeat?.pollingOk ?? false,
    errorsLastMinute: heartbeat?.errorsLastMinute ?? 0,
  });
  const apiLevel = classifyTelegramApi({
    heartbeatAgeMs: age,
    errorAgeMs: errorAge,
    apiLatencyAvgMs: heartbeat?.apiLatencyAvgMs ?? 0,
  });
  const channelLevel = classifyAccess({ heartbeatAgeMs: age, ok: heartbeat?.channelAdmin ?? false });
  const groupLevel = classifyAccess({ heartbeatAgeMs: age, ok: heartbeat?.groupOk ?? false });
  const heartbeatDetails = heartbeat ? { heartbeat: { ...heartbeat } } : {};

  return [
    {
      service: "telegram_bot",
      status: botLevel,
      latencyMs: null,
      detail: clipLine(botDetail(heartbeat, age, botLevel)),
      details: heartbeatDetails,
    },
    {
      service: "telegram_api",
      status: apiLevel,
      latencyMs: age !== null && age <= BOT_STALE_MS && heartbeat ? Math.round(heartbeat.apiLatencyAvgMs) : null,
      detail: clipLine(apiDetail(heartbeat, apiLevel)),
      details: heartbeat ? { apiLatencyAvgMs: heartbeat.apiLatencyAvgMs } : {},
    },
    {
      service: "channel_access",
      status: channelLevel,
      latencyMs: null,
      detail: clipLine(channelLevel === "down" ? "no heartbeat" : heartbeat?.channelAdmin ? "channel admin" : "not a channel admin"),
      details: heartbeat ? { channelAdmin: heartbeat.channelAdmin } : {},
    },
    {
      service: "admin_group_access",
      status: groupLevel,
      latencyMs: null,
      detail: clipLine(groupLevel === "down" ? "no heartbeat" : heartbeat?.groupOk ? "group ok" : "group unavailable"),
      details: heartbeat ? { groupOk: heartbeat.groupOk } : {},
    },
  ];
}

function heartbeatAge(heartbeat: HeartbeatSnapshot | null, now: number): number | null {
  if (!heartbeat) return null;
  const received = Date.parse(heartbeat.receivedAt);
  if (!Number.isFinite(received)) return null;
  return Math.max(0, now - received);
}

function errorAgeMs(heartbeat: HeartbeatSnapshot | null, now: number): number | null {
  if (!heartbeat?.lastTelegramErrorAt) return null;
  const at = Date.parse(heartbeat.lastTelegramErrorAt);
  if (!Number.isFinite(at)) return null;
  return Math.max(0, now - at);
}

function botDetail(heartbeat: HeartbeatSnapshot | null, age: number | null, level: ServiceSample["status"]): string {
  if (!heartbeat || age === null) return "no heartbeat";
  if (level === "down" && age > BOT_STALE_MS) return `heartbeat ${Math.round(age / 1000)}s ago`;
  if (!heartbeat.pollingOk) return `v${heartbeat.version} · polling stopped`;
  return `v${heartbeat.version} · polling · ${heartbeat.updatesLastMinute}/min · errors ${heartbeat.errorsLastMinute} · fsm ${heartbeat.fsmStorage}`;
}

function apiDetail(heartbeat: HeartbeatSnapshot | null, level: ServiceSample["status"]): string {
  if (!heartbeat || level === "down") return "no heartbeat";
  if (heartbeat.lastTelegramError) return heartbeat.lastTelegramError;
  return `latency ${Math.round(heartbeat.apiLatencyAvgMs)}ms`;
}
