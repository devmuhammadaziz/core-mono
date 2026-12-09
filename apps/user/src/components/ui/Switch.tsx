"use client";

import * as SwitchPrimitive from "@radix-ui/react-switch";
import { cn } from "@/lib/cn";

type SwitchProps = React.ComponentPropsWithoutRef<typeof SwitchPrimitive.Root> & {
  label?: string;
  layout?: "inline" | "row";
};

export function Switch({
  className,
  label,
  id,
  layout = "inline",
  ...props
}: SwitchProps) {
  const switchId = id ?? (label ? `switch-${label.replace(/\s+/g, "-")}` : undefined);
  return (
    <label
      htmlFor={switchId}
      className={cn(
        "inline-flex min-h-11 cursor-pointer items-center gap-3 rounded-[10px] px-1 text-[15px] font-medium text-ink transition-colors hover:bg-canvas",
        layout === "row" && "flex w-full justify-between gap-4 px-1",
        props.disabled && "cursor-not-allowed opacity-50"
      )}
    >
      {label ? <span className="min-w-0 text-left leading-5">{label}</span> : null}
      <SwitchPrimitive.Root
        id={switchId}
        className={cn(
          "peer inline-flex h-[26px] w-[44px] shrink-0 items-center rounded-full border border-transparent bg-border transition-colors data-[state=checked]:bg-primary",
          className
        )}
        {...props}
      >
        <SwitchPrimitive.Thumb className="block size-[22px] translate-x-[2px] rounded-full bg-surface shadow transition-transform data-[state=checked]:translate-x-[20px]" />
      </SwitchPrimitive.Root>
    </label>
  );
}
