const ANALYTICS_CACHE_MS = 60_000;

type Entry = { expires: number; data: unknown };

const store = new Map<string, Entry>();

export async function withAnalyticsCache<T>(key: string, load: () => Promise<T>, now = Date.now()): Promise<T> {
  const hit = store.get(key);
  if (hit && hit.expires > now) return hit.data as T;
  const data = await load();
  store.set(key, { expires: now + ANALYTICS_CACHE_MS, data });
  return data;
}

export function clearAnalyticsCache(): void {
  store.clear();
}
