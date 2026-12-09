"use client";

import { useState } from "react";
import { Copy, TickCircle } from "iconsax-react";
import { toast } from "sonner";

export function CopyPhoneButton({ phone }: { phone: string }) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(phone);
      setCopied(true);
      toast.success("Phone copied");
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy");
    }
  }

  return (
    <button
      type="button"
      onClick={() => void handleCopy()}
      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[var(--muted)] transition-colors duration-200 hover:bg-[var(--canvas)] hover:text-[var(--ink)]"
      aria-label="Copy phone number"
    >
      {copied ? (
        <TickCircle size={18} variant="Bold" color="var(--success)" />
      ) : (
        <Copy size={18} color="currentColor" />
      )}
    </button>
  );
}