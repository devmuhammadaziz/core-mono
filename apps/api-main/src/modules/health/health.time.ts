const DAY_MS = 24 * 60 * 60 * 1000;

export function almatyDateKey(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Almaty",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export function recentDateKeys(now: Date, count: number): string[] {
  const today = almatyDateKey(now);
  const [year, month, day] = today.split("-").map((part) => Number(part));
  const start = new Date(Date.UTC(year ?? 1970, (month ?? 1) - 1, day ?? 1));
  const keys: string[] = [];
  for (let age = count - 1; age >= 0; age -= 1) {
    const next = new Date(start.getTime() - age * DAY_MS);
    const y = next.getUTCFullYear();
    const m = String(next.getUTCMonth() + 1).padStart(2, "0");
    const d = String(next.getUTCDate()).padStart(2, "0");
    keys.push(`${y}-${m}-${d}`);
  }
  return keys;
}

export function uptimePercent(ok: number, total: number): number | null {
  if (!Number.isFinite(ok) || !Number.isFinite(total) || total <= 0) return null;
  return Math.round((ok / total) * 1000) / 10;
}
