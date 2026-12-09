"use client";

import { Warning2 } from "iconsax-react";
import { Button } from "@/components/ui/Button";

export function ErrorState({
  title = "Could not load this view",
  message,
  onRetry,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="rounded-2xl border border-danger/30 bg-surface px-6 py-10 text-center" role="alert">
      <div className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-danger/10 text-danger">
        <Warning2 size={24} variant="Bold" color="currentColor" />
      </div>
      <p className="mt-4 text-base font-semibold text-ink">{title}</p>
      <p className="mt-1 text-sm text-muted">{message}</p>
      {onRetry ? (
        <Button className="mt-4" variant="secondary" size="sm" onClick={onRetry}>
          Try again
        </Button>
      ) : null}
    </div>
  );
}
