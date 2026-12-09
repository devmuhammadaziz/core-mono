"use client";

import { cn } from "@/lib/cn";

type TextareaProps = React.TextareaHTMLAttributes<HTMLTextAreaElement> & {
  label?: string;
  error?: string;
  helper?: string;
  maxLength?: number;
  showCounter?: boolean;
};

export function Textarea({
  className,
  label,
  error,
  helper,
  maxLength,
  showCounter = true,
  id,
  value,
  ...props
}: TextareaProps) {
  const textareaId = id ?? (label ? `ta-${label.replace(/\s+/g, "-")}` : undefined);
  const length = typeof value === "string" ? value.length : 0;

  return (
    <div className="w-full">
      {label ? (
        <label htmlFor={textareaId} className="mb-1.5 block text-sm font-medium text-ink">
          {label}
        </label>
      ) : null}
      <div
        className={cn(
          "field-focus rounded-[12px] border border-border bg-surface",
          error && "border-danger focus-within:border-danger"
        )}
      >
        <textarea
          id={textareaId}
          value={value}
          maxLength={maxLength}
          className={cn(
            "min-h-[120px] w-full resize-y rounded-[12px] bg-transparent px-3.5 py-3 text-[15px] text-ink outline-none placeholder:text-muted",
            className
          )}
          {...props}
        />
      </div>
      <div className="mt-1.5 flex items-start justify-between gap-3">
        <div>
          {error ? <p className="text-sm text-danger">{error}</p> : null}
          {!error && helper ? <p className="text-sm text-muted">{helper}</p> : null}
        </div>
        {showCounter && maxLength ? (
          <p className="shrink-0 text-xs tabular-nums text-muted">
            {length}/{maxLength}
          </p>
        ) : null}
      </div>
    </div>
  );
}
