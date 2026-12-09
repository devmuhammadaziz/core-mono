"use client";

import * as ToggleGroupPrimitive from "@radix-ui/react-toggle-group";
import { cn } from "@/lib/cn";

export function ToggleGroup({
  className,
  ...props
}: React.ComponentPropsWithoutRef<typeof ToggleGroupPrimitive.Root>) {
  return <ToggleGroupPrimitive.Root className={cn("flex flex-wrap gap-2", className)} {...props} />;
}

export function ToggleGroupItem({
  className,
  ...props
}: React.ComponentPropsWithoutRef<typeof ToggleGroupPrimitive.Item>) {
  return (
    <ToggleGroupPrimitive.Item
      className={cn(
        "inline-flex h-10 items-center whitespace-nowrap rounded-[12px] border border-border bg-surface px-3 text-sm font-medium text-ink data-[state=on]:border-primary data-[state=on]:bg-primary-soft data-[state=on]:text-primary",
        className,
      )}
      {...props}
    />
  );
}
