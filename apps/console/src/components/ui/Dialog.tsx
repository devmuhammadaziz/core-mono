"use client";

import * as DialogPrimitive from "@radix-ui/react-dialog";
import { CloseCircle } from "iconsax-react";
import { cn } from "@/lib/cn";

export const Dialog = DialogPrimitive.Root;
export const DialogTrigger = DialogPrimitive.Trigger;
export const DialogClose = DialogPrimitive.Close;

export function DialogContent({
  className,
  children,
  title,
  description,
  showClose = true,
  titleClassName,
  ...props
}: React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content> & {
  title: string;
  description?: string;
  showClose?: boolean;
  titleClassName?: string;
}) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="fixed inset-0 z-[70] bg-ink/40" />
      <DialogPrimitive.Content
        className={cn(
          "fixed left-1/2 top-1/2 z-[70] w-[min(100%-2rem,480px)] -translate-x-1/2 -translate-y-1/2 rounded-[20px] border border-border bg-surface p-6 shadow-menu outline-none",
          className,
        )}
        {...props}
      >
        <DialogPrimitive.Title className={cn("text-lg font-semibold text-ink", titleClassName)}>{title}</DialogPrimitive.Title>
        {description ? (
          <DialogPrimitive.Description className="mt-1 text-sm text-muted">{description}</DialogPrimitive.Description>
        ) : (
          <DialogPrimitive.Description className="sr-only">{title}</DialogPrimitive.Description>
        )}
        {showClose ? (
          <DialogPrimitive.Close className="absolute right-3 top-3 inline-flex size-10 items-center justify-center rounded-[12px] text-muted hover:bg-canvas" aria-label="Close">
            <CloseCircle size={20} color="currentColor" />
          </DialogPrimitive.Close>
        ) : null}
        <div className={cn(description ? "mt-4" : "mt-3")}>{children}</div>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}
