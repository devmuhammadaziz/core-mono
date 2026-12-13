"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import type { CityId, District } from "@core/shared-types";
import {
  WIZARD_STEPS,
  buildListingPayload,
  districtsFor,
  emptyFlowDraft,
  ownerTypesForDeal,
  propertyTypesForDeal,
  validateStep,
  type FlowDraft,
  type FlowErrorCode,
  type FlowStepId,
} from "@core/listing-flow";
import { isValidCityDistrict } from "@core/shared-types";
import { useRouter } from "@/i18n/routing";
import { AuthSheet } from "@/components/auth/AuthSheet";
import { Button } from "@/components/ui/Button";
import { WizardChoices } from "@/components/post/WizardChoices";
import { WizardDetails } from "@/components/post/WizardDetails";
import { WizardMedia } from "@/components/post/WizardMedia";
import { WizardPlace } from "@/components/post/WizardPlace";
import { createWebListing, hasUserSession, readListingDraft, writeListingDraft } from "@/lib/account-api";
import { useAuth } from "@/components/auth/AuthProvider";
import { trackEvent } from "@/lib/telemetry";

export function PostWizard({ editId }: { editId?: string }) {
  const t = useTranslations("post");
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const [step, setStep] = useState<FlowStepId>("dealType");
  const [draft, setDraft] = useState<FlowDraft>(emptyFlowDraft);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<FlowErrorCode | null>(null);
  const [loading, setLoading] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [pending, setPending] = useState<{ id: string; status: string } | null>(null);
  const dirty = useRef(false);
  const stepReady = useRef(false);

  const index = Math.max(0, WIZARD_STEPS.indexOf(step));
  const progress = ((index + 1) / WIZARD_STEPS.length) * 100;

  useEffect(() => {
    if (!stepReady.current) {
      stepReady.current = true;
      return;
    }
    window.scrollTo({ top: 0, behavior: "auto" });
  }, [step]);

  useEffect(() => {
    if (!authLoading && user && !user.onboardingCompleted) {
      router.replace("/onboarding");
    }
  }, [authLoading, router, user]);

  useEffect(() => {
    if (editId) return;
    trackEvent("post_start");
  }, [editId]);

  useEffect(() => {
    let cancel = false;
    void readListingDraft().then((saved) => {
      if (cancel) return;
      if (dirty.current) {
        setReady(true);
        return;
      }
      if (saved) {
        setDraft(saved.draft);
        setStep(saved.step);
      }
      setReady(true);
    });
    return () => {
      cancel = true;
    };
  }, []);

  useEffect(() => {
    if (!ready || pending) return;
    const handle = window.setTimeout(() => {
      void writeListingDraft(draft, step);
    }, 700);
    return () => window.clearTimeout(handle);
  }, [draft, step, ready, pending]);

  function patch(next: Partial<FlowDraft>) {
    dirty.current = true;
    setError(null);
    setDraft((prev) => {
      const merged: FlowDraft = {
        ...prev,
        ...next,
        photos: next.photos ?? prev.photos,
        details: next.details ?? prev.details,
      };
      if (next.dealType && next.dealType !== prev.dealType) {
        if (merged.propertyType && !propertyTypesForDeal(next.dealType).includes(merged.propertyType)) {
          merged.propertyType = undefined;
        }
        if (merged.ownerType && !ownerTypesForDeal(next.dealType).includes(merged.ownerType)) {
          merged.ownerType = undefined;
        }
        merged.details = {};
      }
      if (next.propertyType && next.propertyType !== prev.propertyType) {
        merged.details = {};
      }
      if (next.city && next.city !== prev.city) {
        const allowed = districtsFor(next.city);
        if (!merged.district || !(allowed as readonly string[]).includes(merged.district)) {
          merged.district = undefined;
        }
      }
      if (merged.city && merged.district && !isValidCityDistrict(merged.city as CityId, merged.district as District)) {
        merged.district = undefined;
      }
      return merged;
    });
  }

  function goNext() {
    const issue = validateStep(step, draft);
    if (issue) {
      setError(issue);
      return;
    }
    const next = WIZARD_STEPS[index + 1];
    if (next) setStep(next);
  }

  async function submit() {
    const issue = validateStep(step, draft);
    if (issue) {
      setError(issue);
      return;
    }
    const payload = buildListingPayload(draft);
    if (!payload.ok) {
      setError(payload.code);
      return;
    }
    if (!(await hasUserSession())) {
      setAuthOpen(true);
      return;
    }
    setLoading(true);
    const created = await createWebListing(payload.body);
    setLoading(false);
    if (!created.ok) {
      if (created.status === 401) {
        setAuthOpen(true);
        return;
      }
      toast.error(t("errors.submit"));
      return;
    }
    setPending({ id: created.id, status: created.status });
    toast.success(t("submitted"));
  }

  if (pending) {
    return (
      <div className="mx-auto max-w-xl space-y-4 px-4 py-16 text-center">
        <p className="text-sm font-semibold text-primary">{t("pendingStatus")}</p>
        <h1 className="text-[28px] font-bold text-ink">{t("pendingTitle")}</h1>
        <p className="text-sm text-muted">{t("pendingBody")}</p>
        <Button type="button" onClick={() => router.push("/dashboard?tab=listings")}>
          {t("goMyListings")}
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6 px-4 py-8 md:px-6">
      <div>
        <h1 className="text-[28px] font-bold tracking-[-0.02em] text-ink">
          {editId ? t("editTitle") : t("title")}
        </h1>
        <p className="text-sm text-muted">{t("step", { step: index + 1, total: WIZARD_STEPS.length })}</p>
        <p className="mt-1 text-sm text-muted">{t("freeNote")}</p>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-canvas">
          <div className="h-full bg-primary transition-all duration-200" style={{ width: `${progress}%` }} />
        </div>
      </div>

      <h2 className="text-lg font-semibold text-ink">{t(`steps.${step}`)}</h2>
      {step === "dealType" || step === "propertyType" || step === "ownerType" ? (
        <WizardChoices step={step} draft={draft} onChange={patch} />
      ) : null}
      {step === "location" ? <WizardPlace draft={draft} onChange={patch} /> : null}
      {step === "details" || step === "terms" ? (
        <WizardDetails step={step} draft={draft} onChange={patch} />
      ) : null}
      {step === "photos" || step === "phone" || step === "description" ? (
        <WizardMedia step={step} draft={draft} onChange={patch} />
      ) : null}
      {error ? <p className="text-sm text-danger">{t(`errors.${error}`)}</p> : null}

      <div className="flex items-center justify-between gap-3">
        <Button
          type="button"
          variant="secondary"
          disabled={index === 0}
          onClick={() => {
            const prev = WIZARD_STEPS[index - 1];
            if (prev) setStep(prev);
          }}
        >
          {t("back")}
        </Button>
        {step === "description" ? (
          <Button type="button" loading={loading} onClick={() => void submit()}>
            {t("submit")}
          </Button>
        ) : (
          <Button type="button" onClick={goNext}>
            {t("next")}
          </Button>
        )}
      </div>

      <AuthSheet
        open={authOpen}
        onOpenChange={setAuthOpen}
        intent="post"
        onSuccess={() => {
          void submit();
        }}
      />
    </div>
  );
}
