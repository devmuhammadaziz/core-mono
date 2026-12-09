export function topSlices(rows: { name: string; value: number }[], limit = 5): { name: string; value: number }[] {
  const sorted = rows.filter((row) => row.value > 0).sort((a, b) => b.value - a.value);
  const head = sorted.slice(0, limit);
  const rest = sorted.slice(limit).reduce((sum, row) => sum + row.value, 0);
  if (rest > 0) head.push({ name: "Other", value: rest });
  return head;
}
