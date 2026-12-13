"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { GoogleButton } from "./GoogleButton";
import { TelegramButton } from "./TelegramButton";
import { TelegramLogin } from "./TelegramLogin";
import type { PublicUser, TelegramStart } from "@/lib/auth";

type LoginView =
  | { name: "methods" }
  | { name: "wait"; token: string; deepLink: string }
  | { name: "conflict" }
  | { name: "expired" };

type AuthPanelProps = {
  nextPath?: string;
  onAuthenticated: (user: PublicUser | null) => void;
};

export function AuthPanel({ nextPath, onAuthenticated }: AuthPanelProps) {
  const t = useTranslations("auth");
  const [view, setView] = useState<LoginView>({ name: "methods" });

  function onStarted(started: TelegramStart) {
    setView({ name: "wait", token: started.token, deepLink: started.deepLink });
  }

  if (view.name !== "methods") {
    return (
      <TelegramLogin
        mode={view.name}
        token={view.name === "wait" ? view.token : ""}
        deepLink={view.name === "wait" ? view.deepLink : ""}
        onAuthenticated={onAuthenticated}
        onConflict={() => setView({ name: "conflict" })}
        onExpired={() => setView({ name: "expired" })}
        onRestart={() => setView({ name: "methods" })}
      />
    );
  }

  return (
    <div className="space-y-4 pb-2">
      <GoogleButton nextPath={nextPath} />
      <TelegramButton onStarted={onStarted} />
      <p className="text-xs leading-5 text-muted">{t("legal")}</p>
    </div>
  );
}
