"use client";

import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis, Legend } from "recharts";
import { formatCompact, formatDay, formatTime } from "@/lib/format";

export type ChartLine = { key: string; name: string; color: string };
export type ChartRow = Record<string, string | number>;

const tooltipStyle = {
  background: "var(--surface)",
  border: "1px solid var(--border)",
  borderRadius: 12,
  fontSize: 13,
};

export function LineSeriesChart({
  rows,
  lines,
  axis = "day",
}: {
  rows: ChartRow[];
  lines: ChartLine[];
  axis?: "day" | "time";
}) {
  const data = rows.map((row) => {
    const raw = String(row.t ?? row.date ?? "");
    return { ...row, label: axis === "time" ? formatTime(raw) : formatDay(raw) };
  });
  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid stroke="var(--border)" strokeDasharray="4 4" vertical={false} />
        <XAxis dataKey="label" tick={{ fill: "var(--muted)", fontSize: 12 }} axisLine={false} tickLine={false} minTickGap={24} />
        <YAxis tick={{ fill: "var(--muted)", fontSize: 12 }} axisLine={false} tickLine={false} width={44} tickFormatter={(value: number) => formatCompact(value)} />
        <Tooltip contentStyle={tooltipStyle} />
        <Legend verticalAlign="top" align="right" iconType="circle" wrapperStyle={{ fontSize: 12, color: "var(--muted)" }} />
        {lines.map((line) => (
          <Line key={line.key} type="monotone" dataKey={line.key} name={line.name} stroke={line.color} strokeWidth={2} dot={false} />
        ))}
      </LineChart>
    </ResponsiveContainer>
  );
}
