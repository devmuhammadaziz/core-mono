"use client";

import { Warning2 } from "iconsax-react";
import { Button } from "./Button";

type ErrorStateProps = {
  title: string;
  description: string;
  retryLabel: string;
  onRetry: () => void;
};

export function ErrorState({
  title,
  description,
  retryLabel,
  onRetry,
}: ErrorStateProps) {
  return (
    <div className="flex flex-col items-center justify-center gap-4 px-4 py-16 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-full bg-danger/10 text-danger">
        <Warning2 size={24} color="currentColor" variant="Bold" aria-hidden />
      </div>
      <div className="max-w-sm space-y-2">
        <h2 className="text-[22px] font-bold tracking-[-0.02em] text-ink">
          {title}
        </h2>
        <p className="text-sm text-muted">{description}</p>
      </div>
      <Button type="button" variant="secondary" onClick={onRetry}>
        {retryLabel}
      </Button>
    </div>
  );
}
