"use client";

import * as SwitchPrimitive from "@radix-ui/react-switch";
import { cn } from "@/lib/cn";

type SwitchProps = React.ComponentPropsWithoutRef<typeof SwitchPrimitive.Root> & {
  label?: string;
};

export function Switch({ className, label, id, ...props }: SwitchProps) {
  const switchId = id ?? (label ? `switch-${label.replace(/\s+/g, "-").toLowerCase()}` : undefined);
  return (
    <label htmlFor={switchId} className="inline-flex min-h-11 cursor-pointer items-center gap-3 text-sm font-medium text-ink">
      <SwitchPrimitive.Root
        id={switchId}
        className={cn(
          "inline-flex h-[26px] w-11 shrink-0 items-center rounded-full bg-border transition-colors data-[state=checked]:bg-primary",
          className,
        )}
        {...props}
      >
        <SwitchPrimitive.Thumb className="block size-[22px] translate-x-0.5 rounded-full bg-surface transition-transform data-[state=checked]:translate-x-[18px]" />
      </SwitchPrimitive.Root>
      {label ? <span>{label}</span> : null}
    </label>
  );
}
