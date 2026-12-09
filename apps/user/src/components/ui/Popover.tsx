"use client";

import * as PopoverPrimitive from "@radix-ui/react-popover";
import { cn } from "@/lib/cn";

export const Popover = PopoverPrimitive.Root;
export const PopoverTrigger = PopoverPrimitive.Trigger;
export const PopoverAnchor = PopoverPrimitive.Anchor;
export const PopoverClose = PopoverPrimitive.Close;

export function PopoverContent({
  className,
  align = "start",
  sideOffset = 8,
  collisionPadding = 12,
  variant = "panel",
  ...props
}: React.ComponentPropsWithoutRef<typeof PopoverPrimitive.Content> & {
  variant?: "menu" | "panel";
}) {
  return (
    <PopoverPrimitive.Portal>
      <PopoverPrimitive.Content
        align={align}
        sideOffset={sideOffset}
        collisionPadding={collisionPadding}
        className={cn(
          "z-[60] outline-none",
          variant === "menu" && "menu-surface",
          variant === "panel" &&
            "h-auto max-h-[min(80vh,var(--radix-popper-available-height))] w-auto overflow-y-auto rounded-[16px] border border-border/60 bg-surface p-4 shadow-[var(--shadow-menu)] animate-[menu-in_140ms_var(--ease-out)]",
          className
        )}
        {...props}
      />
    </PopoverPrimitive.Portal>
  );
}
