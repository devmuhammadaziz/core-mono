"use client";

import * as VisuallyHiddenPrimitive from "@radix-ui/react-visually-hidden";

export function VisuallyHidden({
  children,
  ...props
}: React.ComponentPropsWithoutRef<typeof VisuallyHiddenPrimitive.Root>) {
  return <VisuallyHiddenPrimitive.Root {...props}>{children}</VisuallyHiddenPrimitive.Root>;
}
