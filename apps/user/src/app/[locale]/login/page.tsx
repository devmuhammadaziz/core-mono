"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/routing";
import { EmailForm } from "@/components/auth/EmailForm";
import { GoogleButton } from "@/components/auth/GoogleButton";
import { TelegramButton } from "@/components/auth/TelegramButton";
import { DEMO_EMAIL, DEMO_PASSWORD } from "@/lib/constants";

export default function LoginPage() {
  const t = useTranslations("auth");
  const router = useRouter();

  function done() {
    router.push("/profile");
  }

  return (
    <div className="mx-auto max-w-md space-y-6 px-4 py-12">
      <div className="space-y-2 text-center">
        <h1 className="text-[28px] font-bold tracking-[-0.02em] text-ink">{t("title")}</h1>
        <p className="text-sm text-muted">
          {t("demoHint", { email: DEMO_EMAIL, password: DEMO_PASSWORD })}
        </p>
      </div>
      <GoogleButton onSuccess={done} />
      <TelegramButton onSuccess={done} />
      <div className="flex items-center gap-3 text-xs uppercase tracking-wide text-muted">
        <span className="h-px flex-1 bg-border" />
        {t("or")}
        <span className="h-px flex-1 bg-border" />
      </div>
      <EmailForm onSuccess={done} />
    </div>
  );
}
