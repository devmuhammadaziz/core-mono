"use client";

import { ArrowDown2 } from "iconsax-react";
import { cn } from "@/lib/cn";

type FilterPillProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  active?: boolean;
  count?: number;
  withChevron?: boolean;
};

export function FilterPill({
  className,
  active,
  count,
  withChevron = true,
  children,
  ...props
}: FilterPillProps) {
  return (
    <button
      type="button"
      className={cn(
        "inline-flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-full border border-border bg-surface px-4 text-sm font-semibold text-ink transition-colors hover:bg-canvas data-[state=open]:border-primary data-[state=open]:bg-primary-soft data-[state=open]:text-primary",
        active && "border-primary bg-primary-soft text-primary",
        className
      )}
      {...props}
    >
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap [&_svg]:shrink-0">
        {children}
      </span>
      {typeof count === "number" && count > 0 ? (
        <span className="tabular-nums">· {count}</span>
      ) : null}
      {withChevron ? (
        <ArrowDown2 size={14} color="currentColor" className="shrink-0" />
      ) : null}
    </button>
  );
}
