import type { HealthOverviewDTO, IncidentDTO } from "@core/shared-types";

export type UptimeDay = { date: string; percent: number | null };

export type ServiceView = {
  service: string;
  status: "operational" | "degraded" | "down";
  latencyMs: number | null;
  lastChecked: string;
  detail: string;
  uptime90: UptimeDay[];
};

export type HostView = {
  loadavg: [number, number, number];
  cpuCount: number;
  memoryTotalBytes: number;
  memoryFreeBytes: number;
  diskTotalBytes: number | null;
  diskFreeBytes: number | null;
  processUptimeSeconds: number;
  osUptimeSeconds: number;
};

export type BotView = {
  version: string;
  startedAt: string;
  pollingOk: boolean;
  lastUpdateAt: string | null;
  updatesLastMinute: number;
  errorsLastMinute: number;
  apiLatencyAvgMs: number;
  jobQueueDepth: number;
  lastTelegramOkAt: string | null;
  lastTelegramError: string | null;
  lastTelegramErrorAt: string | null;
  channelAdmin: boolean;
  groupOk: boolean;
  fsmStorage: string;
  receivedAt: string;
};

export type HealthBoard = HealthOverviewDTO & {
  state: "operational" | "degraded" | "down";
  pending: boolean;
  services: ServiceView[];
  host: HostView | null;
  bot: BotView | null;
  incidents: IncidentDTO[];
};

export const METRIC_RANGES = ["1h", "6h", "24h", "7d", "30d"] as const;
export type MetricRange = (typeof METRIC_RANGES)[number];

export function isMetricRange(value: string | undefined): value is MetricRange {
  return METRIC_RANGES.some((range) => range === value);
}
