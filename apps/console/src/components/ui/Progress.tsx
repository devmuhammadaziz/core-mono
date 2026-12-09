"use client";

import * as ProgressPrimitive from "@radix-ui/react-progress";
import { cn } from "@/lib/cn";

export function Progress({ value, className }: { value: number; className?: string }) {
  const safe = Math.max(0, Math.min(100, value));
  return (
    <ProgressPrimitive.Root
      value={safe}
      className={cn("relative h-1.5 w-full overflow-hidden rounded-full bg-canvas", className)}
    >
      <ProgressPrimitive.Indicator
        className="h-full bg-primary transition-[width] duration-200"
        style={{ width: `${safe}%` }}
      />
    </ProgressPrimitive.Root>
  );
}
