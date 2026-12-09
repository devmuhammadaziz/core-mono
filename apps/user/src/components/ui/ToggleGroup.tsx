"use client";

import * as ToggleGroupPrimitive from "@radix-ui/react-toggle-group";
import { cn } from "@/lib/cn";

type Option = { value: string; label: string };

type ToggleGroupProps = {
  type?: "single" | "multiple";
  value?: string | string[];
  onValueChange?: (value: string | string[]) => void;
  options: Option[];
  className?: string;
  itemClassName?: string;
  variant?: "rooms" | "pills";
  "aria-label"?: string;
};

export function ToggleGroup({
  type = "multiple",
  value,
  onValueChange,
  options,
  className,
  itemClassName,
  variant = "rooms",
  "aria-label": ariaLabel,
}: ToggleGroupProps) {
  const commonItem =
    variant === "rooms"
      ? "inline-flex h-12 min-w-12 shrink-0 items-center justify-center whitespace-nowrap rounded-[12px] border border-border bg-surface px-3 text-[15px] font-semibold text-ink transition-colors hover:bg-canvas data-[state=on]:border-ink data-[state=on]:bg-ink data-[state=on]:text-white"
      : "inline-flex h-10 shrink-0 items-center justify-center whitespace-nowrap rounded-full border border-border bg-surface px-4 text-sm font-semibold text-ink transition-colors hover:bg-canvas data-[state=on]:border-primary data-[state=on]:bg-primary-soft data-[state=on]:text-primary";

  if (type === "single") {
    return (
      <ToggleGroupPrimitive.Root
        type="single"
        value={typeof value === "string" ? value : undefined}
        onValueChange={(v) => onValueChange?.(v)}
        className={cn("flex flex-wrap gap-2", className)}
        aria-label={ariaLabel}
      >
        {options.map((opt) => (
          <ToggleGroupPrimitive.Item
            key={opt.value}
            value={opt.value}
            className={cn(commonItem, itemClassName)}
          >
            {opt.label}
          </ToggleGroupPrimitive.Item>
        ))}
      </ToggleGroupPrimitive.Root>
    );
  }

  return (
    <ToggleGroupPrimitive.Root
      type="multiple"
      value={Array.isArray(value) ? value : []}
      onValueChange={(v) => onValueChange?.(v)}
      className={cn("flex flex-wrap gap-2", className)}
      aria-label={ariaLabel}
    >
      {options.map((opt) => (
        <ToggleGroupPrimitive.Item
          key={opt.value}
          value={opt.value}
          className={cn(commonItem, itemClassName)}
        >
          {opt.label}
        </ToggleGroupPrimitive.Item>
      ))}
    </ToggleGroupPrimitive.Root>
  );
}
