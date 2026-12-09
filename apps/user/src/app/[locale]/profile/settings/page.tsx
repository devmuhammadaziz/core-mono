"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { useRouter } from "@/i18n/routing";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { PhoneInput } from "@/components/ui/PhoneInput";
import {
  changePassword,
  deleteAccount,
  signOut,
  updateProfile,
} from "@/lib/mock-db";
import { useMockStore } from "@/lib/mock-db/store";
import { useMounted } from "@/hooks/useMounted";
import { TELEGRAM_BOT_URL } from "@/lib/constants";

export default function SettingsPage() {
  const t = useTranslations("profileSettings");
  const session = useMockStore((s) => s.session);
  const mounted = useMounted();
  const router = useRouter();
  const locale = useLocale();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [nextPassword, setNextPassword] = useState("");

  useEffect(() => {
    if (!mounted) return;
    if (!session) {
      router.push("/login");
      return;
    }
    setName(session.name);
    setEmail(session.email ?? "");
    setPhone(session.phone ?? "");
  }, [session, router, mounted]);

  if (!mounted || !session) return null;

  return (
    <div className="mx-auto max-w-[640px] space-y-8 px-4 py-8 md:px-6">
      <h1 className="text-[28px] font-bold text-ink">{t("title")}</h1>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-ink">{t("profile")}</h2>
        <Input label={t("name")} value={name} onChange={(e) => setName(e.target.value)} />
        <Input label={t("email")} value={email} onChange={(e) => setEmail(e.target.value)} />
        <PhoneInput label={t("phone")} value={phone} onChange={setPhone} />
        <Button
          type="button"
          onClick={async () => {
            await updateProfile({ name, email, phone });
            toast.success(t("saved"));
          }}
        >
          {t("save")}
        </Button>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-ink">{t("preferences")}</h2>
        <p className="text-sm text-muted">
          {t("language")}: {locale.toUpperCase()}
        </p>
        <Button
          type="button"
          variant="secondary"
          onClick={() => window.open(TELEGRAM_BOT_URL, "_blank", "noopener,noreferrer")}
        >
          {t("connectTelegram")}
        </Button>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-ink">{t("password")}</h2>
        <Input
          type="password"
          label={t("currentPassword")}
          value={currentPassword}
          onChange={(e) => setCurrentPassword(e.target.value)}
        />
        <Input
          type="password"
          label={t("newPassword")}
          value={nextPassword}
          onChange={(e) => setNextPassword(e.target.value)}
        />
        <Button
          type="button"
          variant="secondary"
          onClick={async () => {
            try {
              await changePassword(currentPassword, nextPassword);
              toast.success(t("passwordChanged"));
              setCurrentPassword("");
              setNextPassword("");
            } catch {
              toast.error(t("passwordError"));
            }
          }}
        >
          {t("changePassword")}
        </Button>
      </section>

      <section className="space-y-3">
        <Button
          type="button"
          variant="ghost"
          onClick={async () => {
            await signOut();
            router.push("/");
          }}
        >
          {t("logout")}
        </Button>
        <Button
          type="button"
          variant="secondary"
          onClick={async () => {
            if (!window.confirm(t("confirmDelete"))) return;
            await deleteAccount();
            toast.success(t("accountDeleted"));
            router.push("/");
          }}
        >
          {t("deleteAccount")}
        </Button>
      </section>
    </div>
  );
}
