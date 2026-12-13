import { hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { RequireSession } from "@/components/auth/RequireSession";
import { getServerUser } from "@/lib/auth-server";
import { redirect, routing } from "@/i18n/routing";

type LayoutProps = {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
};

export default async function DashboardLayout({ children, params }: LayoutProps) {
  const { locale } = await params;
  setRequestLocale(locale);
  const user = await getServerUser();
  if (user && !user.onboardingCompleted && hasLocale(routing.locales, locale)) {
    redirect({ href: "/onboarding", locale });
  }

  return <RequireSession mode="app">{children}</RequireSession>;
}
