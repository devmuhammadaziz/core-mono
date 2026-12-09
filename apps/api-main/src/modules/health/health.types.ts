import type { HealthServiceName } from "./health.constants";

export type HealthLevel = "operational" | "degraded" | "down";

export type StoredHealthStatus = "ok" | "degraded" | "down";

export type HeartbeatSnapshot = {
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

export type HostStats = {
  loadavg: [number, number, number];
  cpuCount: number;
  memoryTotalBytes: number;
  memoryFreeBytes: number;
  diskTotalBytes: number | null;
  diskFreeBytes: number | null;
  processUptimeSeconds: number;
  osUptimeSeconds: number;
};

export type ServiceSample = {
  service: HealthServiceName;
  status: HealthLevel;
  latencyMs: number | null;
  detail: string;
  details: Record<string, unknown>;
  sampledAt?: string;
};

export type HealthSnapshot = {
  checkedAt: string;
  database: "connected" | "disconnected";
  services: ServiceSample[];
  host: HostStats | null;
  bot: HeartbeatSnapshot | null;
};
