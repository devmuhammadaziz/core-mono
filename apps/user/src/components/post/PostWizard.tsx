"use client";

import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { z } from "zod";
import { toast } from "sonner";
import type { CityId, CreateListingDraft, District, RoomCount } from "@core/shared-types";
import { useRouter } from "@/i18n/routing";
import { AuthSheet } from "@/components/auth/AuthSheet";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { PhoneInput } from "@/components/ui/PhoneInput";
import { PriceInput } from "@/components/ui/PriceInput";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { ToggleGroup } from "@/components/ui/ToggleGroup";
import { createListing, updateListingStatus } from "@/lib/mock-db";
import { useMockStore } from "@/lib/mock-db/store";
import { useMounted } from "@/hooks/useMounted";
import {
  CITIES,
  DEFAULT_CITY,
  districtsForCity,
  KASPI_CARD_MOCK,
  PRICING_PLANS,
  ROOM_OPTIONS,
} from "@/lib/constants";
import { formatArea, formatPrice } from "@/lib/format";
import { compressImage } from "@/lib/compress-image";
import { trackEvent } from "@/lib/telemetry";

const STEPS = 5;

export function PostWizard({ editId }: { editId?: string }) {
  const t = useTranslations("post");
  const td = useTranslations("listing");
  const router = useRouter();
  const mounted = useMounted();
  const session = useMockStore((s) => s.session);
  const [authOpen, setAuthOpen] = useState(false);
  const [pendingSubmit, setPendingSubmit] = useState(false);
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [successId, setSuccessId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Partial<CreateListingDraft>>({
    city: DEFAULT_CITY,
    district: "esil",
    rooms: 2,
    furnished: "full",
    petsAllowed: false,
    childrenAllowed: true,
    buildingType: "monolith",
    yearBuilt: 2018,
    ceilingHeight: 2.8,
    condition: "good",
    amenities: ["internet", "elevator", "balcony"],
    appliances: ["fridge", "stove", "washer"],
    utilitiesIncluded: false,
    minTermMonths: 12,
    availableFrom: new Date().toISOString().slice(0, 10),
    photos: [],
    planId: "standard",
    kitchenArea: 10,
    deposit: 0,
  });

  const progress = (step / STEPS) * 100;

  useEffect(() => {
    if (editId) return;
    trackEvent("post_start");
  }, [editId]);

  const cityOptions = useMemo(
    () => CITIES.map((c) => ({ value: c, label: td(`cities.${c}`) })),
    [td]
  );

  const districtOptions = useMemo(
    () =>
      districtsForCity(draft.city ?? DEFAULT_CITY).map((d) => ({
        value: d,
        label: td(`districts.${d}`),
      })),
    [td, draft.city]
  );

  function patch(next: Partial<CreateListingDraft>) {
    setDraft((prev) => ({ ...prev, ...next }));
  }

  function validateStep() {
    if (step === 1) {
      const schema = z.object({
        city: z.string(),
        district: z.string(),
        address: z.string().min(3),
        complex: z.string().min(2),
        rooms: z.number(),
        area: z.number().min(15),
        floor: z.number().min(1),
        floorsTotal: z.number().min(1),
        price: z.number().min(50000),
      });
      const parsed = schema.safeParse(draft);
      if (!parsed.success) {
        setErrors({ form: t("errors.basics") });
        return false;
      }
    }
    if (step === 2) {
      const schema = z.object({
        title: z.string().min(10),
        description: z.string().min(40).max(800),
      });
      const parsed = schema.safeParse(draft);
      if (!parsed.success) {
        setErrors({ form: t("errors.details") });
        return false;
      }
    }
    if (step === 3 && (!draft.photos || draft.photos.length < 1)) {
      setErrors({ form: t("errors.photos") });
      return false;
    }
    if (step === 4) {
      const phone = (draft.contactPhone ?? "").replace(/\D/g, "");
      if (phone.length < 8 || phone.length > 15) {
        setErrors({ form: t("errors.phone") });
        return false;
      }
    }
    setErrors({});
    return true;
  }

  async function onPhotosSelected(files: FileList | null) {
    if (!files) return;
    const next = [...(draft.photos ?? [])];
    for (const file of Array.from(files)) {
      if (next.length >= 6) break;
      if (!file.type.startsWith("image/")) continue;
      const dataUrl = await compressImage(file);
      next.push(dataUrl);
    }
    patch({ photos: next });
  }

  async function submit() {
    if (!mounted) return;
    if (!session) {
      setPendingSubmit(true);
      setAuthOpen(true);
      return;
    }
    setLoading(true);
    try {
      const orderCode = `AD-${Math.floor(1000 + Math.random() * 9000)}`;
      const payload = {
        ...draft,
        deposit: draft.deposit || draft.price || 0,
        orderCode,
      } as CreateListingDraft;
      const listing = await createListing(payload);
      await updateListingStatus(listing.id, "PENDING_REVIEW");
      setSuccessId(listing.id);
      setPendingSubmit(false);
      toast.success(t("submitted"));
    } catch {
      toast.error(t("errors.submit"));
    } finally {
      setLoading(false);
    }
  }

  if (successId) {
    return (
      <div className="mx-auto max-w-xl space-y-4 px-4 py-16 text-center">
        <h1 className="text-[28px] font-bold text-ink">{t("successTitle")}</h1>
        <p className="text-sm text-muted">{t("successBody")}</p>
        <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
          <Button type="button" onClick={() => router.push("/profile/listings")}>
            {t("goMyListings")}
          </Button>
          <Button type="button" variant="secondary" onClick={() => router.push(`/listings/${successId}`)}>
            {t("viewListing")}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6 px-4 py-8 md:px-6">
      <div>
        <h1 className="text-[28px] font-bold tracking-[-0.02em] text-ink">
          {editId ? t("editTitle") : t("title")}
        </h1>
        <p className="text-sm text-muted">{t("step", { step, total: STEPS })}</p>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-canvas">
          <div className="h-full bg-primary transition-all duration-200" style={{ width: `${progress}%` }} />
        </div>
      </div>

      {step === 1 ? (
        <div className="space-y-4">
          <div className="space-y-1.5">
            <p className="text-sm font-medium text-ink">{t("city")}</p>
            <Select
              options={cityOptions}
              value={draft.city}
              onValueChange={(value) => {
                const city = value as CityId;
                const nextDistricts = districtsForCity(city);
                patch({
                  city,
                  district: nextDistricts.includes(draft.district as District)
                    ? draft.district
                    : nextDistricts[0],
                });
              }}
              placeholder={t("city")}
            />
          </div>
          <div className="space-y-1.5">
            <p className="text-sm font-medium text-ink">{t("district")}</p>
            <Select
              options={districtOptions}
              value={draft.district}
              onValueChange={(value) => patch({ district: value as District })}
              placeholder={t("district")}
            />
          </div>
          <Input label={t("address")} value={draft.address ?? ""} onChange={(e) => patch({ address: e.target.value })} />
          <Input label={t("complex")} value={draft.complex ?? ""} onChange={(e) => patch({ complex: e.target.value })} />
          <div className="space-y-2">
            <p className="text-sm font-medium text-ink">{td("roomsShort")}</p>
            <ToggleGroup
              type="single"
              variant="rooms"
              value={String(draft.rooms ?? 2)}
              onValueChange={(value) => {
                if (typeof value === "string" && value) {
                  patch({ rooms: Number(value) as RoomCount });
                }
              }}
              options={ROOM_OPTIONS.map((r) => ({
                value: String(r),
                label: r === 0 ? td("studio") : r === 4 ? "4+" : String(r),
              }))}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input
              type="number"
              inputMode="numeric"
              label={t("area")}
              value={draft.area ?? ""}
              onChange={(e) => patch({ area: Number(e.target.value) })}
            />
            <Input
              type="number"
              inputMode="numeric"
              label={t("kitchenArea")}
              value={draft.kitchenArea ?? ""}
              onChange={(e) => patch({ kitchenArea: Number(e.target.value) })}
            />
            <Input
              type="number"
              inputMode="numeric"
              label={t("floor")}
              value={draft.floor ?? ""}
              onChange={(e) => patch({ floor: Number(e.target.value) })}
            />
            <Input
              type="number"
              inputMode="numeric"
              label={t("floorsTotal")}
              value={draft.floorsTotal ?? ""}
              onChange={(e) => patch({ floorsTotal: Number(e.target.value) })}
            />
            <PriceInput
              label={t("price")}
              value={draft.price ?? ""}
              onChange={(value) =>
                patch({
                  price: typeof value === "number" ? value : 0,
                  deposit: typeof value === "number" ? value : 0,
                })
              }
            />
            <PriceInput
              label={t("deposit")}
              value={draft.deposit ?? ""}
              onChange={(value) =>
                patch({ deposit: typeof value === "number" ? value : 0 })
              }
            />
          </div>
        </div>
      ) : null}

      {step === 2 ? (
        <div className="space-y-4">
          <Input label={t("listingTitle")} value={draft.title ?? ""} onChange={(e) => patch({ title: e.target.value })} />
          <Textarea
            label={t("description")}
            maxLength={800}
            value={draft.description ?? ""}
            onChange={(e) => patch({ description: e.target.value })}
          />
        </div>
      ) : null}

      {step === 3 ? (
        <div className="space-y-4">
          <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-[16px] border border-dashed border-border bg-canvas px-4 py-10 text-center">
            <span className="font-semibold text-ink">{t("uploadPhotos")}</span>
            <span className="text-sm text-muted">{t("uploadHint")}</span>
            <input
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => void onPhotosSelected(e.target.files)}
            />
          </label>
          <div className="grid grid-cols-3 gap-2">
            {(draft.photos ?? []).map((photo, index) => (
              <div key={photo.slice(0, 32)} className="relative aspect-square overflow-hidden rounded-[12px] bg-canvas">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={photo} alt="" className="h-full w-full object-cover" />
                <button
                  type="button"
                  className="absolute right-1 top-1 rounded-full bg-ink/70 px-2 text-xs text-white"
                  onClick={() =>
                    patch({
                      photos: (draft.photos ?? []).filter((_, i) => i !== index),
                    })
                  }
                >
                  ×
                </button>
                {index === 0 ? (
                  <span className="absolute bottom-1 left-1 rounded bg-primary px-1.5 text-[10px] font-semibold text-white">
                    {t("cover")}
                  </span>
                ) : null}
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {step === 4 ? (
        <div className="space-y-4">
          <PhoneInput
            label={t("phone")}
            value={draft.contactPhone ?? ""}
            onChange={(value) => patch({ contactPhone: value })}
          />
          <Input
            label={t("telegram")}
            placeholder="@username"
            value={draft.telegramUsername ?? ""}
            onChange={(e) => patch({ telegramUsername: e.target.value.replace("@", "") })}
          />
        </div>
      ) : null}

      {step === 5 ? (
        <div className="space-y-4">
          <div className="rounded-[16px] bg-canvas p-4">
            <p className="font-bold text-ink">{draft.title}</p>
            <p className="text-sm text-muted">
              {draft.address} · {formatArea(draft.area ?? 0)} · {formatPrice(draft.price ?? 0)}
            </p>
          </div>
          <div className="space-y-2">
            {PRICING_PLANS.map((plan) => (
              <button
                key={plan.id}
                type="button"
                className={`flex w-full items-center justify-between rounded-[12px] border px-4 py-3 text-left ${
                  draft.planId === plan.id
                    ? "border-primary bg-primary-soft"
                    : "border-border bg-surface"
                }`}
                onClick={() => patch({ planId: plan.id })}
              >
                <span className="font-semibold text-ink">{t(`plans.${plan.id}`)}</span>
                <span className="tabular-nums text-ink">{formatPrice(plan.priceKzt)}</span>
              </button>
            ))}
          </div>
          <div className="rounded-[16px] bg-hero-navy p-4 text-white">
            <p className="font-semibold">{t("kaspiTitle")}</p>
            <p className="mt-2 text-sm text-white/80">{t("kaspiCard")}: {KASPI_CARD_MOCK}</p>
            <p className="text-sm text-white/80">
              {t("kaspiAmount")}:{" "}
              {formatPrice(PRICING_PLANS.find((p) => p.id === draft.planId)?.priceKzt ?? 5000)}
            </p>
            <p className="mt-2 text-sm text-white/80">{t("kaspiHint")}</p>
          </div>
          <label className="flex cursor-pointer flex-col gap-2 rounded-[12px] border border-border p-4">
            <span className="text-sm font-semibold text-ink">{t("receipt")}</span>
            <input
              type="file"
              accept="application/pdf"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                if (file.type !== "application/pdf" || file.size > 5 * 1024 * 1024) {
                  toast.error(t("errors.receipt"));
                  return;
                }
                patch({ receiptName: file.name });
              }}
            />
            {draft.receiptName ? (
              <span className="text-xs text-muted">{draft.receiptName}</span>
            ) : null}
          </label>
        </div>
      ) : null}

      {errors.form ? <p className="text-sm text-danger">{errors.form}</p> : null}

      <div className="flex items-center justify-between gap-3">
        <Button
          type="button"
          variant="secondary"
          disabled={step === 1}
          onClick={() => setStep((s) => Math.max(1, s - 1))}
        >
          {t("back")}
        </Button>
        {step < STEPS ? (
          <Button
            type="button"
            onClick={() => {
              if (validateStep()) setStep((s) => s + 1);
            }}
          >
            {t("next")}
          </Button>
        ) : (
          <Button type="button" loading={loading} onClick={() => void submit()}>
            {t("submit")}
          </Button>
        )}
      </div>

      <AuthSheet
        open={authOpen}
        onOpenChange={(open) => {
          setAuthOpen(open);
          if (!open) setPendingSubmit(false);
        }}
        intent="post"
        onSuccess={() => {
          if (pendingSubmit) void submit();
        }}
      />
    </div>
  );
}
