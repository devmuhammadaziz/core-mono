"use client";

import { cn } from "@/lib/cn";

type TextareaProps = React.TextareaHTMLAttributes<HTMLTextAreaElement> & {
  label?: string;
  error?: string;
  hint?: string;
};

export function Textarea({ className, label, error, hint, id, maxLength, value, ...props }: TextareaProps) {
  const inputId = id ?? (label ? label.toLowerCase().replace(/\s+/g, "-") : undefined);
  const length = typeof value === "string" ? value.length : 0;
  return (
    <div className="w-full">
      {label ? (
        <label htmlFor={inputId} className="mb-1.5 block text-sm font-medium text-ink">
          {label}
        </label>
      ) : null}
      <textarea
        id={inputId}
        value={value}
        maxLength={maxLength}
        className={cn(
          "field-focus min-h-28 w-full rounded-[12px] border border-border bg-surface px-3.5 py-3 text-[15px] text-ink outline-none placeholder:text-muted",
          error && "border-danger",
          className,
        )}
        {...props}
      />
      <div className="mt-1.5 flex items-start justify-between gap-3">
        {error ? (
          <p className="text-[13px] text-danger" role="alert">
            {error}
          </p>
        ) : hint ? (
          <p className="text-[13px] text-muted">{hint}</p>
        ) : (
          <span />
        )}
        {maxLength ? <span className="text-[13px] tabular-nums text-muted">{length}/{maxLength}</span> : null}
      </div>
    </div>
  );
}
