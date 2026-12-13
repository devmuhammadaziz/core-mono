"use client";

import { useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import { Clock, Danger } from "iconsax-react";
import { Button } from "@/components/ui/Button";
import { useAuth } from "@/components/auth/AuthProvider";
import { pollTelegramStatus, type PublicUser } from "@/lib/auth";
import { SupportForm } from "./SupportForm";

type TelegramLoginProps = {
  mode: "wait" | "conflict" | "expired";
  token: string;
  deepLink: string;
  onAuthenticated: (user: PublicUser | null) => void;
  onConflict: () => void;
  onExpired: () => void;
  onRestart: () => void;
};

export function TelegramLogin({
  mode,
  token,
  deepLink,
  onAuthenticated,
  onConflict,
  onExpired,
  onRestart,
}: TelegramLoginProps) {
  const t = useTranslations("auth");
  const { refresh } = useAuth();
  const refreshRef = useRef(refresh);
  const onAuthenticatedRef = useRef(onAuthenticated);
  const onConflictRef = useRef(onConflict);
  const onExpiredRef = useRef(onExpired);
  refreshRef.current = refresh;
  onAuthenticatedRef.current = onAuthenticated;
  onConflictRef.current = onConflict;
  onExpiredRef.current = onExpired;

  useEffect(() => {
    if (mode !== "wait" || !token) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    async function tick() {
      try {
        const status = await pollTelegramStatus(token);
        if (cancelled) return;
        if (status.status === "ready") {
          const me = await refreshRef.current();
          if (!cancelled) onAuthenticatedRef.current(me ?? status.user ?? null);
          return;
        }
        if (status.status === "conflict") {
          onConflictRef.current();
          return;
        }
        if (status.status === "expired") {
          onExpiredRef.current();
          return;
        }
      } catch {
        // Keep polling through transient network errors.
      }
      if (!cancelled) timer = setTimeout(() => void tick(), 2000);
    }

    void tick();
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [mode, token]);

  if (mode === "conflict") {
    return (
      <div className="space-y-4">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary-soft text-danger">
          <Danger size={24} color="currentColor" variant="Bold" />
        </div>
        <div className="space-y-1">
          <h3 className="text-lg font-semibold text-ink">{t("conflictTitle")}</h3>
          <p className="text-sm text-muted">{t("conflictBody")}</p>
        </div>
        <SupportForm />
        <Button type="button" variant="ghost" className="w-full" onClick={onRestart}>
          {t("back")}
        </Button>
      </div>
    );
  }

  if (mode === "expired") {
    return (
      <div className="space-y-4">
        <h3 className="text-lg font-semibold text-ink">{t("expiredTitle")}</h3>
        <p className="text-sm text-muted">{t("expiredBody")}</p>
        <Button type="button" className="w-full" onClick={onRestart}>
          {t("tryAgain")}
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary-soft text-primary">
        <Clock size={24} color="currentColor" variant="Bold" />
      </div>
      <div className="space-y-1">
        <h3 className="text-lg font-semibold text-ink">{t("waitingTitle")}</h3>
        <p className="text-sm text-muted">{t("waitingBody")}</p>
      </div>
      <Button
        type="button"
        className="w-full"
        onClick={() => window.open(deepLink, "_blank", "noopener,noreferrer")}
      >
        {t("openTelegram")}
      </Button>
      <p className="text-sm text-muted">{t("waitingHint")}</p>
      <Button type="button" variant="ghost" className="w-full" onClick={onRestart}>
        {t("back")}
      </Button>
    </div>
  );
}
