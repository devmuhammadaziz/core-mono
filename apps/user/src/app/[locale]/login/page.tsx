"use client";

import { useEffect } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/routing";
import { AuthPanel } from "@/components/auth/AuthPanel";
import { useAuth } from "@/components/auth/AuthProvider";
import type { PublicUser } from "@/lib/auth";

export default function LoginPage() {
  const t = useTranslations("auth");
  const router = useRouter();
  const { user, loading } = useAuth();

  useEffect(() => {
    if (loading || !user) return;
    router.replace(user.onboardingCompleted ? "/dashboard" : "/onboarding");
  }, [loading, router, user]);

  function onAuthenticated(next: PublicUser | null) {
    router.push(!next || !next.onboardingCompleted ? "/onboarding" : "/dashboard");
  }

  return (
    <div className="mx-auto max-w-md space-y-6 px-4 py-12">
      <div className="space-y-2 text-center">
        <h1 className="text-[28px] font-bold tracking-[-0.02em] text-ink">{t("title")}</h1>
        <p className="text-sm text-muted">{t("intents.default")}</p>
      </div>
      <AuthPanel onAuthenticated={onAuthenticated} />
    </div>
  );
}
