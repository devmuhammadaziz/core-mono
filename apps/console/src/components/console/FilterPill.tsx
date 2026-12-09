import { cn } from "@/lib/cn";

export function filterPillClass(active: boolean): string {
  return cn(
    "inline-flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-full border px-4 text-sm font-medium",
    active ? "border-primary bg-primary-soft text-primary" : "border-border bg-surface text-ink hover:border-muted",
  );
}

export function FilterPill({
  active = false,
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { active?: boolean }) {
  return <button type="button" className={cn(filterPillClass(active), className)} {...props} />;
}
