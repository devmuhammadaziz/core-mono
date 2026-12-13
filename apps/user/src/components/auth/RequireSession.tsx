"use client";

import { useEffect } from "react";
import { useRouter } from "@/i18n/routing";
import { useAuth } from "@/components/auth/AuthProvider";

type RequireSessionProps = {
  children: React.ReactNode;
  mode: "app" | "onboarding";
};

export function RequireSession({ children, mode }: RequireSessionProps) {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace("/");
      return;
    }
    if (mode === "app" && !user.onboardingCompleted) {
      router.replace("/onboarding");
    }
    if (mode === "onboarding" && user.onboardingCompleted) {
      router.replace("/dashboard");
    }
  }, [loading, mode, router, user]);

  if (loading || !user) {
    return (
      <div className="mx-auto max-w-[720px] px-4 py-16">
        <div className="h-8 w-48 animate-pulse rounded-full bg-canvas" />
        <div className="mt-6 h-40 animate-pulse rounded-[16px] bg-canvas" />
      </div>
    );
  }

  if (mode === "app" && !user.onboardingCompleted) return null;
  if (mode === "onboarding" && user.onboardingCompleted) return null;
  return children;
}
