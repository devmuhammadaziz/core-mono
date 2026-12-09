export function safeDetails(input: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input)) {
    if (!key || key.startsWith("$") || key.includes(".") || key.length > 64) continue;
    const clean = safeValue(value);
    if (clean !== undefined) out[key] = clean;
  }
  return out;
}

function safeValue(value: unknown): unknown {
  if (typeof value === "string") return value.slice(0, 500);
  if (typeof value === "boolean" || value === null) return value;
  if (typeof value === "number") return Number.isFinite(value) ? value : undefined;
  if (Array.isArray(value)) {
    const numbers = value.filter((item): item is number => typeof item === "number" && Number.isFinite(item));
    return numbers.length === value.length ? numbers : undefined;
  }
  if (typeof value === "object") return safeDetails(value as Record<string, unknown>);
  return undefined;
}
