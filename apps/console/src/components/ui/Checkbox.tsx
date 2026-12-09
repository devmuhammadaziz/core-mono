"use client";

import * as CheckboxPrimitive from "@radix-ui/react-checkbox";
import { TickCircle } from "iconsax-react";
import { cn } from "@/lib/cn";

type CheckboxProps = React.ComponentPropsWithoutRef<typeof CheckboxPrimitive.Root> & {
  label?: string;
};

export function Checkbox({ className, label, id, ...props }: CheckboxProps) {
  const checkboxId = id ?? (label ? `check-${label.replace(/\s+/g, "-").toLowerCase()}` : undefined);
  return (
    <label htmlFor={checkboxId} className="inline-flex min-h-11 cursor-pointer items-center gap-3 text-sm font-medium text-ink">
      <CheckboxPrimitive.Root
        id={checkboxId}
        className={cn(
          "flex size-5 items-center justify-center rounded-[6px] border border-border bg-surface text-on-primary data-[state=checked]:border-primary data-[state=checked]:bg-primary",
          className,
        )}
        {...props}
      >
        <CheckboxPrimitive.Indicator>
          <TickCircle size={16} variant="Bold" color="currentColor" />
        </CheckboxPrimitive.Indicator>
      </CheckboxPrimitive.Root>
      {label ? <span>{label}</span> : null}
    </label>
  );
}
