"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { startTelegram, type TelegramStart } from "@/lib/auth";
import { cn } from "@/lib/cn";

type TelegramButtonProps = {
  onStarted: (started: TelegramStart) => void;
  className?: string;
  label?: string;
  variant?: "primary" | "secondary" | "ink" | "ghost";
};

function TelegramMark() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden fill="currentColor">
      <path d="M21.94 4.24c.18-.75-.48-1.37-1.2-1.1L2.7 9.7c-.74.28-.72 1.34.03 1.58l4.6 1.47 1.77 5.63c.2.64 1.02.82 1.48.34l2.58-2.7 4.64 3.41c.58.42 1.4.1 1.55-.62l2.59-14.57ZM9.2 14.1l-.3 2.84-.96-3.04 8.73-6.72-7.47 6.92Z" />
    </svg>
  );
}

export function TelegramButton({
  onStarted,
  className,
  label,
  variant = "secondary",
}: TelegramButtonProps) {
  const t = useTranslations("auth");
  const [loading, setLoading] = useState(false);

  async function handleClick() {
    setLoading(true);
    try {
      const started = await startTelegram();
      window.open(started.deepLink, "_blank", "noopener,noreferrer");
      onStarted(started);
    } catch {
      toast.error(t("errors.generic"));
    } finally {
      setLoading(false);
    }
  }

  return (
    <Button
      type="button"
      variant={variant}
      className={cn("w-full", className)}
      loading={loading}
      onClick={() => void handleClick()}
    >
      <TelegramMark />
      {label ?? t("continueTelegram")}
    </Button>
  );
}
