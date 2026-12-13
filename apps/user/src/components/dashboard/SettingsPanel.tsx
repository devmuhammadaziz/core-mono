"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { TickCircle } from "iconsax-react";
import { useRouter } from "@/i18n/routing";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { PhoneInput } from "@/components/ui/PhoneInput";
import { Select } from "@/components/ui/Select";
import { ToggleGroup } from "@/components/ui/ToggleGroup";
import { useAuth } from "@/components/auth/AuthProvider";
import { TelegramLogin } from "@/components/auth/TelegramLogin";
import { ApiError, apiBase } from "@/lib/api-client";
import {
  isUserLanguage,
  startTelegram,
  updateProfile,
  type UserLanguage,
} from "@/lib/auth";
import { CITIES, DEFAULT_CITY, LOCALE_LABELS, type CityId } from "@/lib/constants";

function cityOrDefault(value: string | undefined): CityId {
  if (value && (CITIES as readonly string[]).includes(value)) return value as CityId;
  return DEFAULT_CITY;
}

export function SettingsPanel() {
  const t = useTranslations("dashboard");
  const cities = useTranslations("listing.cities");
  const locale = useLocale();
  const router = useRouter();
  const { user, setUser, refresh } = useAuth();
  const [name, setName] = useState(user?.name ?? "");
  const [phone, setPhone] = useState(user?.phone ?? "");
  const [city, setCity] = useState<CityId>(cityOrDefault(user?.city));
  const [language, setLanguage] = useState<UserLanguage>(
    user?.language && isUserLanguage(user.language) ? user.language : "ru",
  );
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [tgLink, setTgLink] = useState<{ token: string; deepLink: string } | null>(null);
  const [tgMode, setTgMode] = useState<"wait" | "conflict" | "expired">("wait");
  const [linking, setLinking] = useState(false);

  useEffect(() => {
    if (!user) return;
    setName(user.name);
    setPhone(user.phone ?? "");
    setCity(cityOrDefault(user.city));
    if (isUserLanguage(user.language)) setLanguage(user.language);
  }, [user]);

  async function save() {
    if (name.trim().length < 2) {
      setError(t("errors.name"));
      return;
    }
    if (phone && phone.replace(/\D/g, "").length < 8) {
      setError(t("errors.phone"));
      return;
    }
    setLoading(true);
    setError("");
    try {
      const next = await updateProfile({
        name: name.trim(),
        city,
        language,
        ...(phone ? { phone } : {}),
      });
      setUser(next);
      toast.success(t("saved"));
      if (language !== locale && isUserLanguage(language)) {
        router.replace("/dashboard?tab=settings", { locale: language });
      }
    } catch (caught) {
      if (caught instanceof ApiError && caught.code === "PHONE_TAKEN") setError(t("errors.phoneTaken"));
      else if (caught instanceof ApiError && caught.code === "INVALID_PHONE") setError(t("errors.phone"));
      else setError(t("errors.generic"));
    } finally {
      setLoading(false);
    }
  }

  function connectGoogle() {
    const next = encodeURIComponent(`/${locale}/dashboard?tab=settings`);
    window.location.assign(`${apiBase()}/auth/google?next=${next}`);
  }

  async function connectTelegram() {
    setLinking(true);
    try {
      const started = await startTelegram({ link: true });
      setTgLink({ token: started.token, deepLink: started.deepLink });
      setTgMode("wait");
      window.open(started.deepLink, "_blank", "noopener,noreferrer");
    } catch {
      toast.error(t("errors.generic"));
    } finally {
      setLinking(false);
    }
  }

  return (
    <div className="max-w-lg space-y-6">
      <div className="space-y-4 rounded-[16px] bg-surface p-5">
        <p className="text-sm text-muted">{t("settingsBody")}</p>
        <Input label={t("name")} value={name} maxLength={120} onChange={(event) => setName(event.target.value)} />
        <PhoneInput label={t("phone")} value={phone} onChange={setPhone} />
        <div>
          <p className="mb-1.5 text-sm font-medium text-ink">{t("city")}</p>
          <Select
            aria-label={t("city")}
            value={city}
            onValueChange={(value) => setCity(cityOrDefault(value))}
            options={CITIES.map((id) => ({ value: id, label: cities(id) }))}
          />
        </div>
        <div className="space-y-1.5">
          <p className="text-sm font-medium text-ink">{t("language")}</p>
          <ToggleGroup
            type="single"
            variant="pills"
            aria-label={t("language")}
            value={language}
            onValueChange={(value) => {
              if (typeof value === "string" && isUserLanguage(value)) setLanguage(value);
            }}
            options={(["ru", "kk", "en"] as const).map((code) => ({ value: code, label: LOCALE_LABELS[code] }))}
          />
        </div>
        {error ? <p className="text-sm text-danger">{error}</p> : null}
        <Button type="button" loading={loading} onClick={() => void save()}>
          {t("save")}
        </Button>
      </div>

      <div className="space-y-3 rounded-[16px] bg-surface p-5">
        <p className="text-sm font-semibold text-ink">{t("connected")}</p>
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-ink">Google</p>
            <p className="text-xs text-muted">
              {user?.googleLinked ? t("connectedYes") : t("connectedNo")}
            </p>
          </div>
          {user?.googleLinked ? (
            <TickCircle size={20} color="currentColor" variant="Bold" className="text-success" />
          ) : (
            <Button type="button" size="sm" variant="secondary" onClick={connectGoogle}>
              {t("connectGoogle")}
            </Button>
          )}
        </div>
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-ink">Telegram</p>
            <p className="text-xs text-muted">
              {user?.telegramLinked ? t("connectedYes") : t("connectedNo")}
            </p>
          </div>
          {user?.telegramLinked ? (
            <TickCircle size={20} color="currentColor" variant="Bold" className="text-success" />
          ) : (
            <Button type="button" size="sm" variant="secondary" loading={linking} onClick={() => void connectTelegram()}>
              {t("connectTelegram")}
            </Button>
          )}
        </div>
        {tgLink ? (
          <TelegramLogin
            mode={tgMode}
            token={tgLink.token}
            deepLink={tgLink.deepLink}
            onAuthenticated={async () => {
              setTgLink(null);
              await refresh();
              toast.success(t("telegramLinked"));
            }}
            onConflict={() => setTgMode("conflict")}
            onExpired={() => setTgMode("expired")}
            onRestart={() => void connectTelegram()}
          />
        ) : null}
      </div>
    </div>
  );
}
