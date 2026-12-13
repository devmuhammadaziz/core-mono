"use client";

import { useTranslations } from "next-intl";
import type { FlowDraft } from "@core/listing-flow";
import {
  DEAL_TYPES,
  ownerTypesForDeal,
  propertyTypesForDeal,
} from "@core/listing-flow";
import { ToggleGroup } from "@/components/ui/ToggleGroup";

type Props = {
  step: "dealType" | "propertyType" | "ownerType";
  draft: FlowDraft;
  onChange: (patch: Partial<FlowDraft>) => void;
};

export function WizardChoices({ step, draft, onChange }: Props) {
  const t = useTranslations("post");

  if (step === "dealType") {
    return (
      <ToggleGroup
        type="single"
        variant="pills"
        aria-label={t("dealType")}
        value={draft.dealType ?? ""}
        onValueChange={(value) => {
          if (value === "rent" || value === "sale") onChange({ dealType: value });
        }}
        options={DEAL_TYPES.map((id) => ({
          value: id,
          label: id === "sale" ? t("dealSale") : t("dealRent"),
        }))}
      />
    );
  }

  if (step === "propertyType") {
    return (
      <ToggleGroup
        type="single"
        variant="pills"
        aria-label={t("propertyType")}
        value={draft.propertyType ?? ""}
        onValueChange={(value) => {
          if (value === "apartment" || value === "house" || value === "room" || value === "commercial" || value === "land") {
            onChange({ propertyType: value });
          }
        }}
        options={propertyTypesForDeal(draft.dealType).map((id) => ({
          value: id,
          label: t(`property.${id}`),
        }))}
      />
    );
  }

  return (
    <ToggleGroup
      type="single"
      variant="pills"
      aria-label={t("ownerType")}
      value={draft.ownerType ?? ""}
      onValueChange={(value) => {
        if (value === "owner" || value === "agent" || value === "developer") onChange({ ownerType: value });
      }}
      options={ownerTypesForDeal(draft.dealType).map((id) => ({
        value: id,
        label: t(`owner.${id}`),
      }))}
    />
  );
}
