import { Suspense } from "react";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { Inter } from "next/font/google";
import { NextIntlClientProvider, hasLocale } from "next-intl";
import { getMessages, getTranslations, setRequestLocale } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { Header } from "@/components/layout/Header";
import { SiteBanner } from "@/components/layout/SiteBanner";
import { BANNER_DISMISS_COOKIE, dismissedBannerIds, loadPublicNotices } from "@/lib/public-config";
import { BottomTabBar } from "@/components/layout/BottomTabBar";
import { Footer } from "@/components/layout/Footer";
import { AuthProvider } from "@/components/auth/AuthProvider";
import { TelemetryProvider } from "@/components/TelemetryProvider";
import { ToastProvider } from "@/components/ui/Toast";
import { TooltipProvider } from "@/components/ui/Tooltip";
import "@/styles/globals.css";

const inter = Inter({
  subsets: ["latin", "cyrillic", "cyrillic-ext"],
  display: "swap",
  variable: "--font-inter",
});

type LocaleLayoutProps = {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
};

async function SiteBannerSlot({ locale }: { locale: string }) {
  try {
    const jar = await cookies();
    const dismissed = dismissedBannerIds(jar.get(BANNER_DISMISS_COOKIE)?.value);
    const notices = (await loadPublicNotices(locale)).filter((notice) => !dismissed.has(notice.id));
    if (notices.length === 0) return null;
    return <SiteBanner notices={notices} />;
  } catch {
    return null;
  }
}

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta" });
  return {
    title: t("title"),
    description: t("description"),
    icons: {
      icon: [
        { url: "/favicon.ico", sizes: "any" },
        { url: "/icon.png", type: "image/png", sizes: "32x32" },
      ],
      apple: [{ url: "/apple-icon.png", sizes: "180x180", type: "image/png" }],
    },
  };
}

export default async function LocaleLayout({
  children,
  params,
}: LocaleLayoutProps) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);
  const messages = await getMessages();

  return (
    <html lang={locale} className={inter.variable}>
      <body className="min-h-screen bg-surface font-sans text-ink antialiased">
        <NextIntlClientProvider messages={messages}>
          <AuthProvider initialUser={null}>
            <TooltipProvider delayDuration={200}>
              <TelemetryProvider />
              <Suspense fallback={null}>
                <SiteBannerSlot locale={locale} />
              </Suspense>
              <Header />
              <main className="pb-24 md:pb-0">{children}</main>
              <Footer />
              <BottomTabBar />
              <ToastProvider />
            </TooltipProvider>
          </AuthProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
