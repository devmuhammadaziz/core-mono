"use client";

import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { useRouter } from "@/i18n/routing";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { PhoneInput } from "@/components/ui/PhoneInput";
import { Select } from "@/components/ui/Select";
import { ToggleGroup } from "@/components/ui/ToggleGroup";
import { useAuth } from "@/components/auth/AuthProvider";
import { ApiError } from "@/lib/api-client";
import { completeOnboarding, isUserLanguage, isUserType, type UserLanguage, type UserType } from "@/lib/auth";
import { CITIES, DEFAULT_CITY, LOCALE_LABELS, type CityId } from "@/lib/constants";

type StepId = "name" | "phone" | "city" | "type" | "language";

function cityOrDefault(value: string | undefined): CityId {
  if (value && (CITIES as readonly string[]).includes(value)) return value as CityId;
  return DEFAULT_CITY;
}

export function OnboardingForm() {
  const t = useTranslations("onboarding");
  const cities = useTranslations("listing.cities");
  const locale = useLocale();
  const router = useRouter();
  const { user, setUser } = useAuth();
  const steps = useMemo<StepId[]>(() => {
    const list: StepId[] = ["name"];
    if (!user?.phone) list.push("phone");
    list.push("city", "type", "language");
    return list;
  }, [user?.phone]);
  const [index, setIndex] = useState(0);
  const [name, setName] = useState(user?.name ?? "");
  const [phone, setPhone] = useState(user?.phone ?? "");
  const [city, setCity] = useState<CityId>(cityOrDefault(user?.city));
  const [userType, setUserType] = useState<UserType>(user?.userType && isUserType(user.userType) ? user.userType : "looking");
  const [language, setLanguage] = useState<UserLanguage>(
    user?.language && isUserLanguage(user.language) ? user.language : isUserLanguage(locale) ? locale : "ru",
  );
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const step = steps[Math.min(index, steps.length - 1)] ?? "name";
  const titles: Record<StepId, string> = {
    name: t("nameTitle"),
    phone: t("phoneTitle"),
    city: t("cityTitle"),
    type: t("typeTitle"),
    language: t("languageTitle"),
  };

  function validate(): boolean {
    if (step === "name" && name.trim().length < 2) {
      setError(t("errors.name"));
      return false;
    }
    if (step === "phone" && phone.replace(/\D/g, "").length < 8) {
      setError(t("errors.phone"));
      return false;
    }
    setError("");
    return true;
  }

  async function finish() {
    setLoading(true);
    try {
      const next = await completeOnboarding({
        name: name.trim(),
        city,
        userType,
        language,
        ...(phone ? { phone } : {}),
      });
      setUser(next);
      toast.success(t("saved"));
      router.replace("/dashboard", { locale: language });
    } catch (caught) {
      const phoneIndex = steps.indexOf("phone");
      if (caught instanceof ApiError && caught.code === "PHONE_TAKEN") {
        setError(t("errors.phoneTaken"));
        if (phoneIndex >= 0) setIndex(phoneIndex);
      } else if (caught instanceof ApiError && (caught.code === "INVALID_PHONE" || caught.code === "PHONE_REQUIRED")) {
        setError(t("errors.phone"));
        if (phoneIndex >= 0) setIndex(phoneIndex);
      } else setError(t("errors.generic"));
    } finally {
      setLoading(false);
    }
  }

  function next() {
    if (!validate()) return;
    if (index >= steps.length - 1) {
      void finish();
      return;
    }
    setIndex((value) => value + 1);
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <p className="text-sm font-medium text-muted">
          {t("step", { current: Math.min(index, steps.length - 1) + 1, total: steps.length })}
        </p>
        <h1 className="text-balance text-[28px] font-bold tracking-[-0.02em] text-ink">{titles[step]}</h1>
      </div>
      {step === "name" ? (
        <Input label={t("nameLabel")} value={name} maxLength={120} autoComplete="name" onChange={(event) => setName(event.target.value)} error={error} />
      ) : null}
      {step === "phone" ? (
        <PhoneInput label={t("phoneLabel")} helper={error ? undefined : t("phoneHelper")} value={phone} onChange={setPhone} error={error} />
      ) : null}
      {step === "city" ? (
        <div>
          <p className="mb-1.5 text-sm font-medium text-ink">{t("cityLabel")}</p>
          <Select
            aria-label={t("cityLabel")}
            value={city}
            onValueChange={(value) => setCity(cityOrDefault(value))}
            options={CITIES.map((id) => ({ value: id, label: cities(id) }))}
          />
        </div>
      ) : null}
      {step === "type" ? (
        <ToggleGroup
          type="single"
          variant="pills"
          aria-label={t("typeTitle")}
          value={userType}
          onValueChange={(value) => {
            if (typeof value === "string" && isUserType(value)) setUserType(value);
          }}
          options={[
            { value: "looking", label: t("types.looking") },
            { value: "posting", label: t("types.posting") },
            { value: "both", label: t("types.both") },
          ]}
        />
      ) : null}
      {step === "language" ? (
        <ToggleGroup
          type="single"
          variant="pills"
          aria-label={t("languageTitle")}
          value={language}
          onValueChange={(value) => {
            if (typeof value === "string" && isUserLanguage(value)) setLanguage(value);
          }}
          options={(["ru", "kk", "en"] as const).map((code) => ({ value: code, label: LOCALE_LABELS[code] }))}
        />
      ) : null}
      {error && step !== "name" && step !== "phone" ? <p className="text-sm text-danger">{error}</p> : null}
      <div className="flex gap-3">
        {index > 0 ? (
          <Button type="button" variant="secondary" onClick={() => { setError(""); setIndex((value) => Math.max(0, value - 1)); }}>
            {t("back")}
          </Button>
        ) : null}
        <Button type="button" className="flex-1" loading={loading} onClick={next}>
          {index >= steps.length - 1 ? t("finish") : t("continue")}
        </Button>
      </div>
    </div>
  );
}
