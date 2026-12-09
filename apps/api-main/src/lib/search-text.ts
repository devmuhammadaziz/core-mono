import { ApiError } from "./api-error";

export function escapeRegex(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function plainSearch(value: string | undefined, max: number): string | undefined {
  if (value === undefined) {
    return undefined;
  }
  const trimmed = value.trim();
  if (!trimmed) {
    return undefined;
  }
  if (trimmed.includes("$") || trimmed.includes("\0")) {
    throw new ApiError(400, "INVALID_QUERY", "Query contains unsupported characters");
  }
  return trimmed.slice(0, max);
}

export function publicText(value: string, max: number): string {
  return value
    .replace(/<[^>]*>/g, "")
    .replace(/[\u0000-\u001F]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}
