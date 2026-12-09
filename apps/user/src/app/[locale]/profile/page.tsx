"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/routing";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { AuthSheet } from "@/components/auth/AuthSheet";
import { getMyListings, getMessages, getSavedSearches } from "@/lib/mock-db";
import { useMockStore } from "@/lib/mock-db/store";

export default function ProfilePage() {
  const t = useTranslations("profile");
  const session = useMockStore((s) => s.session);
  const favorites = useMockStore((s) => s.favorites);
  const router = useRouter();
  const [authOpen, setAuthOpen] = useState(false);
  const [stats, setStats] = useState({ listings: 0, alerts: 0, messages: 0 });

  useEffect(() => {
    if (!session) {
      setAuthOpen(true);
      return;
    }
    void Promise.all([getMyListings(), getSavedSearches(), getMessages()]).then(
      ([listings, alerts, messages]) => {
        setStats({
          listings: listings.length,
          alerts: alerts.length,
          messages: messages.length,
        });
      }
    );
  }, [session]);

  if (!session) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <h1 className="text-[28px] font-bold text-ink">{t("signInTitle")}</h1>
        <p className="mt-2 text-sm text-muted">{t("signInBody")}</p>
        <div className="mt-6 flex justify-center gap-3">
          <Button type="button" onClick={() => setAuthOpen(true)}>
            {t("signIn")}
          </Button>
          <Button type="button" variant="secondary" onClick={() => router.push("/login")}>
            {t("loginPage")}
          </Button>
        </div>
        <AuthSheet open={authOpen} onOpenChange={setAuthOpen} />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[960px] space-y-8 px-4 py-8 md:px-6">
      <div className="flex items-center gap-4">
        <Avatar name={session.name} size={72} />
        <div>
          <h1 className="text-[28px] font-bold text-ink">{session.name}</h1>
          <p className="text-sm text-muted">{session.email ?? session.telegramUsername}</p>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label={t("listings")} value={stats.listings} href="/profile/listings" />
        <Stat label={t("favorites")} value={favorites.length} href="/favorites" />
        <Stat label={t("alerts")} value={stats.alerts} href="/profile/alerts" />
        <Stat label={t("messages")} value={stats.messages} href="/profile/messages" />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Link className="rounded-[16px] bg-canvas p-4 font-semibold text-ink hover:bg-primary-soft" href="/profile/settings">
          {t("settings")}
        </Link>
        <Link className="rounded-[16px] bg-canvas p-4 font-semibold text-ink hover:bg-primary-soft" href="/post">
          {t("post")}
        </Link>
      </div>
    </div>
  );
}

function Stat({
  label,
  value,
  href,
}: {
  label: string;
  value: number;
  href: string;
}) {
  return (
    <Link href={href} className="rounded-[16px] bg-canvas p-4 hover:bg-primary-soft">
      <p className="text-2xl font-bold tabular-nums text-ink">{value}</p>
      <p className="text-sm text-muted">{label}</p>
    </Link>
  );
}
