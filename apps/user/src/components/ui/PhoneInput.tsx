"use client";

import { Input } from "./Input";

function formatDigits(digits: string): string {
  const d = digits.replace(/\D/g, "").slice(0, 15);
  // KZ-style grouping when it looks like a national mobile after country code 7
  if (d.startsWith("7") && d.length <= 11) {
    const local = d.slice(1);
    const parts = [d.slice(0, 1), local.slice(0, 3), local.slice(3, 6), local.slice(6, 8), local.slice(8, 10)].filter(
      Boolean
    );
    return parts.join(" ");
  }
  // Light grouping for other country codes
  const parts: string[] = [];
  for (let i = 0; i < d.length; i += 3) {
    parts.push(d.slice(i, i + 3));
  }
  return parts.join(" ");
}

type PhoneInputProps = {
  value: string;
  onChange: (e164: string) => void;
  label?: string;
  error?: string;
  helper?: string;
  disabled?: boolean;
  id?: string;
};

/** International E.164 input (+ any country). Stores like +998507193044 / +77001234567 */
export function PhoneInput({
  value,
  onChange,
  label,
  error,
  helper,
  disabled,
  id,
}: PhoneInputProps) {
  const digits = value.replace(/\D/g, "").slice(0, 15);
  const display = formatDigits(digits);

  return (
    <Input
      id={id}
      label={label}
      error={error}
      helper={helper}
      disabled={disabled}
      inputMode="tel"
      autoComplete="tel"
      placeholder="7 700 000 00 00"
      value={display}
      leading={<span className="shrink-0 text-[15px] font-medium text-ink">+</span>}
      onChange={(e) => {
        const next = e.target.value.replace(/\D/g, "").slice(0, 15);
        onChange(next ? `+${next}` : "");
      }}
    />
  );
}
