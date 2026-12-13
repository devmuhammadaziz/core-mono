"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Send2, TickCircle } from "iconsax-react";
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
import { cn } from "@/lib/cn";

function cityOrDefault(value: string | undefined): CityId {
  if (value && (CITIES as readonly string[]).includes(value)) return value as CityId;
  return DEFAULT_CITY;
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
}

function GoogleMark() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden>
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1Z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23Z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18A10.96 10.96 0 0 0 1 12c0 1.77.42 3.45 1.18 4.93l3.66-2.84Z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53Z"
      />
    </svg>
  );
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

  const displayName = name.trim() || user?.name || "";
  const cityLabel = cities(city);

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div className="flex items-center gap-4 rounded-[20px] bg-surface p-5">
        <div className="relative size-16 shrink-0 overflow-hidden rounded-full bg-primary-soft">
          {user?.avatarUrl ? (
            <Image
              src={user.avatarUrl}
              alt={displayName}
              fill
              sizes="64px"
              className="object-cover"
            />
          ) : (
            <span className="flex size-full items-center justify-center text-lg font-bold text-primary">
              {initials(displayName)}
            </span>
          )}
        </div>
        <div className="min-w-0">
          <p className="truncate text-lg font-bold tracking-tight text-ink">{displayName || "—"}</p>
          {user?.email ? (
            <p className="mt-0.5 truncate text-sm text-muted">{user.email}</p>
          ) : null}
          <p className="mt-1 text-sm text-muted">{cityLabel}</p>
        </div>
      </div>

      <section className="space-y-4 rounded-[20px] bg-surface p-5 md:p-6">
        <div>
          <h2 className="text-base font-semibold text-ink">{t("profileSection")}</h2>
          <p className="mt-1 text-sm text-muted">{t("settingsBody")}</p>
        </div>

        <div className="space-y-4">
          <Input
            label={t("name")}
            value={name}
            maxLength={120}
            onChange={(event) => setName(event.target.value)}
          />
          <PhoneInput label={t("phone")} value={phone} onChange={setPhone} />
          {user?.email ? (
            <Input label={t("email")} value={user.email} disabled readOnly />
          ) : null}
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
              options={(["ru", "kk", "en"] as const).map((code) => ({
                value: code,
                label: LOCALE_LABELS[code],
              }))}
            />
          </div>
        </div>

        {error ? <p className="text-sm text-danger">{error}</p> : null}

        <div className="pt-1">
          <Button type="button" loading={loading} onClick={() => void save()}>
            {t("save")}
          </Button>
        </div>
      </section>

      <section className="space-y-4 rounded-[20px] bg-surface p-5 md:p-6">
        <div>
          <h2 className="text-base font-semibold text-ink">{t("accountsSection")}</h2>
          <p className="mt-1 text-sm text-muted">{t("connected")}</p>
        </div>

        <ul className="space-y-2">
          <li className="flex items-center gap-3 rounded-[16px] bg-canvas px-3 py-3">
            <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-[12px] bg-surface">
              <GoogleMark />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-ink">Google</p>
              <p
                className={cn(
                  "text-xs font-medium",
                  user?.googleLinked ? "text-success" : "text-muted",
                )}
              >
                {user?.googleLinked ? t("connectedYes") : t("connectedNo")}
              </p>
            </div>
            {user?.googleLinked ? (
              <TickCircle
                size={20}
                color="currentColor"
                variant="Bold"
                className="shrink-0 text-success"
                aria-hidden
              />
            ) : (
              <Button type="button" size="sm" variant="secondary" onClick={connectGoogle}>
                {t("connectGoogle")}
              </Button>
            )}
          </li>

          <li className="flex items-center gap-3 rounded-[16px] bg-canvas px-3 py-3">
            <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-[12px] bg-surface text-primary">
              <Send2 size={20} color="currentColor" variant="Bold" aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-ink">Telegram</p>
              <p
                className={cn(
                  "text-xs font-medium",
                  user?.telegramLinked ? "text-success" : "text-muted",
                )}
              >
                {user?.telegramLinked ? t("connectedYes") : t("connectedNo")}
              </p>
            </div>
            {user?.telegramLinked ? (
              <TickCircle
                size={20}
                color="currentColor"
                variant="Bold"
                className="shrink-0 text-success"
                aria-hidden
              />
            ) : (
              <Button
                type="button"
                size="sm"
                variant="secondary"
                loading={linking}
                onClick={() => void connectTelegram()}
              >
                {t("connectTelegram")}
              </Button>
            )}
          </li>
        </ul>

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
      </section>
    </div>
  );
}
