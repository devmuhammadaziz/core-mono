import type { DashboardPointDTO, DashboardRange } from "@core/shared-types";

const ALMATY_OFFSET_MS = 5 * 60 * 60 * 1000;

export function almatyDayKey(date: Date): string {
  return new Date(date.getTime() + ALMATY_OFFSET_MS).toISOString().slice(0, 10);
}

export function eachAlmatyDay(from: Date, to: Date): string[] {
  const startShifted = from.getTime() + ALMATY_OFFSET_MS;
  const startUtc = new Date(startShifted);
  let cursor = Date.UTC(startUtc.getUTCFullYear(), startUtc.getUTCMonth(), startUtc.getUTCDate());
  const endKey = almatyDayKey(to);
  const keys: string[] = [];
  for (let guard = 0; guard < 120; guard += 1) {
    const key = new Date(cursor).toISOString().slice(0, 10);
    keys.push(key);
    if (key >= endKey) break;
    cursor += 86_400_000;
  }
  return keys;
}

export function dashboardBounds(range: DashboardRange, now: Date): {
  from: Date;
  to: Date;
  previousFrom: Date;
  days: string[];
} {
  const daysCount = range === "7d" ? 7 : range === "30d" ? 30 : 90;
  const to = now;
  const from = new Date(now.getTime() - daysCount * 86_400_000);
  const previousFrom = new Date(from.getTime() - daysCount * 86_400_000);
  return { from, to, previousFrom, days: eachAlmatyDay(from, to) };
}

export function percentDelta(value: number, previous: number): number {
  if (previous === 0) return value === 0 ? 0 : 100;
  return Math.round(((value - previous) / previous) * 1000) / 10;
}

export function toPoints(days: readonly string[], counts: ReadonlyMap<string, number>): DashboardPointDTO[] {
  return days.map((date) => ({ date, value: counts.get(date) ?? 0 }));
}

export function sparkline(days: readonly string[], counts: ReadonlyMap<string, number>): number[] {
  return days.map((day) => counts.get(day) ?? 0);
}
