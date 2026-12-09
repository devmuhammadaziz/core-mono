"use client";

import { useState } from "react";
import { Eye, EyeSlash } from "iconsax-react";
import { Input } from "@/components/ui/Input";

export function PasswordInput({
  label,
  value,
  onChange,
  autoComplete,
  error,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: string;
  error?: string;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <Input
      label={label}
      type={visible ? "text" : "password"}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      autoComplete={autoComplete}
      error={error}
      trailing={
        <button
          type="button"
          className="inline-flex size-8 items-center justify-center rounded-lg text-muted hover:text-ink"
          aria-label={visible ? "Hide password" : "Show password"}
          onClick={() => setVisible((current) => !current)}
        >
          {visible ? <EyeSlash size={20} color="currentColor" /> : <Eye size={20} color="currentColor" />}
        </button>
      }
    />
  );
}
