"use client";

import { CloseCircle } from "iconsax-react";
import { cn } from "@/lib/cn";

type ChipProps = {
  selected?: boolean;
  onClick?: () => void;
  onRemove?: () => void;
  children: React.ReactNode;
  className?: string;
  removable?: boolean;
  removeLabel?: string;
};

export function Chip({
  selected,
  onClick,
  onRemove,
  children,
  className,
  removable,
  removeLabel,
}: ChipProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={cn(
        "inline-flex h-10 min-h-10 items-center justify-center gap-1.5 rounded-full border px-4 text-sm font-medium transition-colors duration-200",
        selected
          ? "border-primary bg-primary-soft text-primary"
          : "border-border bg-surface text-ink hover:bg-canvas",
        className
      )}
    >
      {children}
      {removable ? (
        <span
          role="button"
          tabIndex={0}
          aria-label={removeLabel}
          className="inline-flex"
          onClick={(event) => {
            event.stopPropagation();
            onRemove?.();
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              event.stopPropagation();
              onRemove?.();
            }
          }}
        >
          <CloseCircle size={16} color="currentColor" variant="Bold" />
        </span>
      ) : null}
    </button>
  );
}
