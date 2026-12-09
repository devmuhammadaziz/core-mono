import { cn } from "@/lib/cn";

export type StatusTone = "success" | "pending" | "publishing" | "danger" | "neutral";

const TONE: Record<StatusTone, string> = {
  success: "bg-success/10 text-success",
  pending: "bg-warning-soft text-warning",
  publishing: "bg-primary-soft text-primary",
  danger: "bg-danger/10 text-danger",
  neutral: "bg-canvas text-muted",
};

const DOT: Record<StatusTone, string> = {
  success: "bg-success",
  pending: "bg-warning",
  publishing: "bg-primary pulse-dot",
  danger: "bg-danger",
  neutral: "bg-muted",
};

export function StatusPill({ tone, children }: { tone: StatusTone; children: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold", TONE[tone])}>
      <span className={cn("size-1.5 rounded-full", DOT[tone])} aria-hidden />
      {children}
    </span>
  );
}
