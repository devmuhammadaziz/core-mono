"use client";

import { cn } from "@/lib/cn";

type InputProps = React.InputHTMLAttributes<HTMLInputElement> & {
  label?: string;
  error?: string;
  hint?: string;
  trailing?: React.ReactNode;
};

export function Input({ className, label, error, hint, trailing, id, ...props }: InputProps) {
  const inputId = id ?? (label ? label.toLowerCase().replace(/\s+/g, "-") : undefined);
  return (
    <div className="w-full">
      {label ? (
        <label htmlFor={inputId} className="mb-1.5 block text-sm font-medium text-ink">
          {label}
        </label>
      ) : null}
      <div
        className={cn(
          "field-focus flex h-12 items-center gap-2 rounded-[12px] border border-border bg-surface px-3.5",
          error && "border-danger",
          props.disabled && "opacity-50",
        )}
      >
        <input
          id={inputId}
          className={cn(
            "h-full min-w-0 flex-1 bg-transparent text-[15px] text-ink outline-none placeholder:text-muted",
            className,
          )}
          {...props}
        />
        {trailing}
      </div>
      {error ? (
        <p className="mt-1.5 text-[13px] text-danger" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="mt-1.5 text-[13px] text-muted">{hint}</p>
      ) : null}
    </div>
  );
}
