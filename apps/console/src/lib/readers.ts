import type {
  AdminBulkResult,
  AdminDashboardDTO,
  AdminListingCounts,
  AdminListingDetailDTO,
  AdminListingPage,
  AdminSessionDTO,
  AdminUsersPage,
  AppSettingsDTO,
  AuditLogPage,
  BotFunnelAnalyticsDTO,
  BroadcastPage,
  BroadcastPreviewDTO,
  ErrorEventPage,
  FunnelAnalyticsDTO,
  GrowthAnalyticsDTO,
  MarketplaceAnalyticsDTO,
  MetricsOverviewDTO,
  RouteMetricDTO,
  TrafficAnalyticsDTO,
  VitalsAnalyticsDTO,
} from "@core/shared-types";
import type { HealthBoard } from "@/lib/health-view";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function readData(value: unknown): unknown {
  if (!isRecord(value) || !("data" in value)) return null;
  return value.data;
}

function readPage<T>(value: unknown, check: (row: unknown) => row is T): { data: T[]; nextCursor?: string } | null {
  const data = readData(value);
  if (!Array.isArray(data) || !data.every(check)) return null;
  const nextCursor = isRecord(value) && typeof value.nextCursor === "string" ? value.nextCursor : undefined;
  return nextCursor ? { data, nextCursor } : { data };
}

function hasNumber(record: Record<string, unknown>, key: string): boolean {
  return typeof record[key] === "number";
}

export function readDashboard(value: unknown): AdminDashboardDTO | null {
  const data = readData(value);
  if (!isRecord(data) || !Array.isArray(data.kpis) || !isRecord(data.series)) return null;
  if (!Array.isArray(data.series.users) || !Array.isArray(data.pending) || !Array.isArray(data.activity)) return null;
  return data as unknown as AdminDashboardDTO;
}

export function readListingPage(value: unknown): AdminListingPage | null {
  if (!isRecord(value) || !Array.isArray(value.data) || !isRecord(value.counts)) return null;
  return value as unknown as AdminListingPage;
}

export function readListingCounts(value: unknown): AdminListingCounts | null {
  return readListingPage(value)?.counts ?? null;
}

export function readListingDetail(value: unknown): AdminListingDetailDTO | null {
  const data = readData(value);
  if (!isRecord(data) || typeof data.id !== "string" || typeof data.photoCount !== "number") return null;
  return data as unknown as AdminListingDetailDTO;
}

export function readUsersPage(value: unknown): AdminUsersPage | null {
  const page = readPage(value, (row): row is AdminUsersPage["data"][number] => isRecord(row) && typeof row.id === "string");
  return page;
}

export function readAuditPage(value: unknown): AuditLogPage | null {
  return readPage(value, (row): row is AuditLogPage["data"][number] => isRecord(row) && typeof row.id === "string");
}

export function readBroadcastPage(value: unknown): BroadcastPage | null {
  return readPage(value, (row): row is BroadcastPage["data"][number] => isRecord(row) && typeof row.id === "string");
}

export function readHealthBoard(value: unknown): HealthBoard | null {
  const data = readData(value);
  if (!isRecord(data) || typeof data.status !== "string" || !Array.isArray(data.services)) return null;
  return data as unknown as HealthBoard;
}

export function readMetrics(value: unknown): MetricsOverviewDTO | null {
  const data = readData(value);
  if (!isRecord(data) || !hasNumber(data, "requests") || !isRecord(data.latencyMs)) return null;
  return data as unknown as MetricsOverviewDTO;
}

export function readRoutes(value: unknown): RouteMetricDTO[] | null {
  const data = readData(value);
  if (!Array.isArray(data)) return null;
  return data as unknown as RouteMetricDTO[];
}

export function readErrors(value: unknown): ErrorEventPage | null {
  return readPage(value, (row): row is ErrorEventPage["data"][number] => isRecord(row) && typeof row.id === "string");
}

export function readTraffic(value: unknown): TrafficAnalyticsDTO | null {
  const data = readData(value);
  if (!isRecord(data) || !Array.isArray(data.series) || !hasNumber(data, "visitors")) return null;
  return data as unknown as TrafficAnalyticsDTO;
}

export function readFunnel(value: unknown): FunnelAnalyticsDTO | null {
  const data = readData(value);
  if (!isRecord(data) || !Array.isArray(data.steps)) return null;
  return data as unknown as FunnelAnalyticsDTO;
}

export function readVitals(value: unknown): VitalsAnalyticsDTO | null {
  const data = readData(value);
  if (!isRecord(data) || !Array.isArray(data.metrics)) return null;
  return data as unknown as VitalsAnalyticsDTO;
}

export function readMarketplace(value: unknown): MarketplaceAnalyticsDTO | null {
  const data = readData(value);
  if (!isRecord(data) || !Array.isArray(data.series) || !Array.isArray(data.byDistrict)) return null;
  return data as unknown as MarketplaceAnalyticsDTO;
}

export function readGrowth(value: unknown): GrowthAnalyticsDTO | null {
  const data = readData(value);
  if (!isRecord(data) || !Array.isArray(data.series) || !isRecord(data.botUsers)) return null;
  return data as unknown as GrowthAnalyticsDTO;
}

export function readBotFunnel(value: unknown): BotFunnelAnalyticsDTO | null {
  const data = readData(value);
  if (!isRecord(data) || !Array.isArray(data.steps)) return null;
  return data as unknown as BotFunnelAnalyticsDTO;
}

export function readSettings(value: unknown): AppSettingsDTO | null {
  const data = readData(value);
  if (!isRecord(data) || typeof data.maintenanceMode !== "boolean" || !isRecord(data.bannerText)) return null;
  return data as unknown as AppSettingsDTO;
}

export function readSessions(value: unknown): AdminSessionDTO[] | null {
  const data = readData(value);
  if (!Array.isArray(data)) return null;
  return data as unknown as AdminSessionDTO[];
}

export function readPreview(value: unknown): BroadcastPreviewDTO | null {
  const data = readData(value);
  if (!isRecord(data) || !hasNumber(data, "count") || !Array.isArray(data.sample)) return null;
  return data as unknown as BroadcastPreviewDTO;
}

export function readEntity<T extends { id: string }>(value: unknown): T | null {
  const data = readData(value);
  if (!isRecord(data) || typeof data.id !== "string") return null;
  return data as unknown as T;
}

export function readBulk(value: unknown): AdminBulkResult | null {
  const data = readData(value);
  if (!isRecord(data) || !Array.isArray(data.ok) || !Array.isArray(data.failed)) return null;
  return data as unknown as AdminBulkResult;
}

export function readPhone(value: unknown): string | null {
  const data = readData(value);
  if (!isRecord(data) || typeof data.phone !== "string" || data.phone.length === 0) return null;
  return data.phone;
}
