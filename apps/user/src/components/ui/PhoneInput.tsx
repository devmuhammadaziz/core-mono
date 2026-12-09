"use client";

import { Input } from "./Input";

function formatLocalDigits(digits: string): string {
  const d = digits.replace(/\D/g, "").slice(0, 10);
  const parts = [d.slice(0, 3), d.slice(3, 6), d.slice(6, 8), d.slice(8, 10)].filter(Boolean);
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

/** Always +7 prefix; stores E.164 like +77001234567 */
export function PhoneInput({
  value,
  onChange,
  label,
  error,
  helper,
  disabled,
  id,
}: PhoneInputProps) {
  const digits = value.replace(/\D/g, "").replace(/^7/, "");
  const display = formatLocalDigits(digits);

  return (
    <Input
      id={id}
      label={label}
      error={error}
      helper={helper}
      disabled={disabled}
      inputMode="tel"
      autoComplete="tel"
      placeholder="700 000 00 00"
      value={display}
      leading={<span className="shrink-0 text-[15px] font-medium text-ink">+7</span>}
      onChange={(e) => {
        const next = e.target.value.replace(/\D/g, "").slice(0, 10);
        onChange(next ? `+7${next}` : "");
      }}
    />
  );
}
