"use client";

import * as CheckboxPrimitive from "@radix-ui/react-checkbox";
import { TickCircle } from "iconsax-react";
import { cn } from "@/lib/cn";

type CheckboxProps = React.ComponentPropsWithoutRef<typeof CheckboxPrimitive.Root> & {
  label?: string;
  hint?: string;
  layout?: "inline" | "row";
};

export function Checkbox({
  className,
  label,
  hint,
  id,
  layout = "inline",
  ...props
}: CheckboxProps) {
  const checkboxId = id ?? (label ? `cb-${label.replace(/\s+/g, "-")}` : undefined);
  return (
    <label
      htmlFor={checkboxId}
      className={cn(
        "group flex min-h-11 cursor-pointer items-center gap-3 rounded-[10px] px-2 text-[15px] font-medium text-ink transition-colors hover:bg-canvas",
        layout === "row" && "w-full justify-between px-3",
        props.disabled && "cursor-not-allowed opacity-50"
      )}
    >
      <span className="flex min-w-0 flex-1 items-center gap-3">
        <CheckboxPrimitive.Root
          id={checkboxId}
          className={cn(
            "flex size-5 shrink-0 items-center justify-center rounded-[6px] border border-border bg-surface text-white transition-colors group-hover:border-muted data-[state=checked]:border-primary data-[state=checked]:bg-primary",
            className
          )}
          {...props}
        >
          <CheckboxPrimitive.Indicator>
            <TickCircle size={14} color="currentColor" variant="Bold" />
          </CheckboxPrimitive.Indicator>
        </CheckboxPrimitive.Root>
        {label ? <span className="truncate">{label}</span> : null}
      </span>
      {hint ? (
        <span className="shrink-0 text-[13px] font-medium tabular-nums text-muted">{hint}</span>
      ) : null}
    </label>
  );
}
