function stringifyCsvValue(value: unknown): string {
  if (value === null || value === undefined) {
    return "";
  }
  if (typeof value === "number") {
    return Number.isFinite(value) ? String(value) : "";
  }
  if (typeof value === "boolean") {
    return value ? "true" : "false";
  }
  if (value instanceof Date) {
    return value.toISOString();
  }
  return String(value);
}

/** RFC 4180 field encoding, with a leading quote on formula-like cells. */
export function escapeCsvField(value: unknown): string {
  let text = stringifyCsvValue(value);
  if (/^[=+\-@\t\r]/.test(text)) {
    text = `'${text}`;
  }
  if (/[",\n\r]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export function toCsv(headers: readonly string[], rows: readonly (readonly unknown[])[]): string {
  const lines = [headers.map((header) => escapeCsvField(header)).join(",")];
  for (const row of rows) {
    lines.push(row.map((cell) => escapeCsvField(cell)).join(","));
  }
  return `${lines.join("\r\n")}\r\n`;
}

export function csvDownload(name: string, csv: string, truncated: boolean): Response {
  const headers: Record<string, string> = {
    "content-type": "text/csv; charset=utf-8",
    "content-disposition": `attachment; filename="${name}"`,
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
  };
  if (truncated) {
    headers["x-export-truncated"] = "1";
  }
  return new Response(`\uFEFF${csv}`, { headers });
}
