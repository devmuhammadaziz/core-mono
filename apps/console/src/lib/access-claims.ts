export type AccessClaims = {
  exp: number;
  mustChangePassword: boolean;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function readAccessClaims(token: string): AccessClaims | null {
  const payload = token.split(".")[1];
  if (!payload || token.split(".").length !== 3) {
    return null;
  }
  try {
    const padded = payload.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (payload.length % 4)) % 4);
    const json: unknown = JSON.parse(atob(padded));
    if (!isRecord(json) || typeof json.exp !== "number" || typeof json.mcp !== "boolean") {
      return null;
    }
    return { exp: json.exp, mustChangePassword: json.mcp };
  } catch {
    return null;
  }
}
