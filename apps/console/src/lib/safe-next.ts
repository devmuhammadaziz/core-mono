export function safeNextPath(raw: string | null | undefined): string {
  if (!raw || raw.length > 512) {
    return "/";
  }
  if (!raw.startsWith("/") || raw.startsWith("//") || raw.includes("\\") || raw.includes("://")) {
    return "/";
  }
  if (/[\u0000-\u001F]/.test(raw)) {
    return "/";
  }
  const path = raw.split("#")[0] ?? "/";
  if (path.startsWith("/login") || path.startsWith("/api")) {
    return "/";
  }
  return path;
}
