"use client";

import { cn } from "@/lib/cn";

type InputProps = React.InputHTMLAttributes<HTMLInputElement> & {
  label?: string;
  error?: string;
  helper?: string;
  leading?: React.ReactNode;
  trailing?: React.ReactNode;
};

export function Input({
  className,
  label,
  error,
  helper,
  leading,
  trailing,
  id,
  ...props
}: InputProps) {
  const inputId = id ?? (label ? `input-${label.replace(/\s+/g, "-")}` : undefined);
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
          error && "border-danger focus-within:border-danger",
          props.disabled && "opacity-50"
        )}
      >
        {leading}
        <input
          id={inputId}
          className={cn(
            "h-full w-full bg-transparent text-[15px] text-ink outline-none placeholder:text-muted",
            className
          )}
          {...props}
        />
        {trailing}
      </div>
      {error ? <p className="mt-1.5 text-sm text-danger">{error}</p> : null}
      {!error && helper ? <p className="mt-1.5 text-sm text-muted">{helper}</p> : null}
    </div>
  );
}
