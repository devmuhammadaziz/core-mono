"use client";

import { formatPriceInput, parsePriceInput } from "@/lib/format";
import { Input } from "./Input";

type PriceInputProps = {
  value: number | "";
  onChange: (value: number | "") => void;
  label?: string;
  error?: string;
  helper?: string;
  disabled?: boolean;
  id?: string;
  placeholder?: string;
};

export function PriceInput({
  value,
  onChange,
  label,
  error,
  helper,
  disabled,
  id,
  placeholder = "0",
}: PriceInputProps) {
  const display = value === "" || value === 0 ? "" : formatPriceInput(Number(value));

  return (
    <Input
      id={id}
      label={label}
      error={error}
      helper={helper}
      disabled={disabled}
      inputMode="numeric"
      placeholder={placeholder}
      value={display}
      trailing={<span className="shrink-0 text-[15px] font-medium text-muted">₸</span>}
      onChange={(e) => {
        const raw = e.target.value;
        if (!raw.trim()) {
          onChange("");
          return;
        }
        onChange(parsePriceInput(raw));
      }}
    />
  );
}
