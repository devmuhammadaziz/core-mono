const KEY = "jayla.recent.v1";
const MAX = 8;

export function rememberListing(id: string): void {
  if (typeof window === "undefined" || !id) return;
  try {
    const current = readRecentIds().filter((item) => item !== id);
    current.unshift(id);
    window.localStorage.setItem(KEY, JSON.stringify(current.slice(0, MAX)));
  } catch {
    // private mode
  }
}

export function readRecentIds(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is string => typeof item === "string").slice(0, MAX);
  } catch {
    return [];
  }
}
