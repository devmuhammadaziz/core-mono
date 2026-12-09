"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { CloseCircle } from "iconsax-react";
import { cn } from "@/lib/cn";

type BottomSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
  fullScreen?: boolean;
};

export function BottomSheet({
  open,
  onOpenChange,
  title,
  description,
  children,
  className,
  fullScreen,
}: BottomSheetProps) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-ink/40 transition-opacity duration-200" />
        <Dialog.Content
          className={cn(
            "fixed z-50 flex flex-col bg-surface outline-none shadow-[var(--shadow-float)]",
            fullScreen
              ? "inset-0"
              : "inset-x-0 bottom-0 max-h-[92vh] rounded-t-[24px] p-4 md:inset-auto md:left-1/2 md:top-1/2 md:w-full md:max-w-lg md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-[24px] md:p-6",
            className
          )}
        >
          <div className="mb-4 flex items-start justify-between gap-3 px-4 pt-4 md:px-0 md:pt-0">
            <div className="space-y-1">
              <Dialog.Title className="text-lg font-bold tracking-[-0.02em] text-ink">
                {title}
              </Dialog.Title>
              {description ? (
                <Dialog.Description className="text-sm text-muted">
                  {description}
                </Dialog.Description>
              ) : (
                <Dialog.Description className="sr-only">{title}</Dialog.Description>
              )}
            </div>
            <Dialog.Close asChild>
              <button
                type="button"
                className="inline-flex h-11 w-11 items-center justify-center rounded-[12px] text-muted hover:bg-canvas"
                aria-label="Close"
              >
                <CloseCircle size={20} color="currentColor" variant="Linear" />
              </button>
            </Dialog.Close>
          </div>
          <div className="overflow-y-auto px-4 pb-4 md:px-0 md:pb-0">{children}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
