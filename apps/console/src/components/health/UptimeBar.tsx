import { cn } from "@/lib/cn";
import { formatPercent } from "@/lib/format";
import type { UptimeDay } from "@/lib/health-view";

function tone(percent: number | null): string {
  if (percent === null) return "bg-border";
  if (percent >= 99) return "bg-success";
  if (percent >= 95) return "bg-warning";
  return "bg-danger";
}

export function UptimeBar({ days }: { days: UptimeDay[] }) {
  if (days.length === 0) return <p className="text-xs text-muted">No uptime samples yet.</p>;
  return (
    <div className="flex h-8 items-stretch gap-px" aria-hidden>
      {days.map((day) => (
        <span
          key={day.date}
          title={`${day.date}: ${formatPercent(day.percent, 0)}`}
          className={cn("min-w-0 flex-1 rounded-[1px]", tone(day.percent))}
        />
      ))}
    </div>
  );
}
