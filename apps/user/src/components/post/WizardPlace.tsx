"use client";

import { useMemo } from "react";
import { useTranslations } from "next-intl";
import type { CityId, District } from "@core/shared-types";
import type { FlowDraft } from "@core/listing-flow";
import { districtsFor, isCityId } from "@core/listing-flow";
import { CITIES } from "@/lib/constants";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";

type Props = {
  draft: FlowDraft;
  onChange: (patch: Partial<FlowDraft>) => void;
};

export function WizardPlace({ draft, onChange }: Props) {
  const t = useTranslations("post");
  const td = useTranslations("listing");
  const optionalLabel = (text: string) => `${text} (${t("optionalMark")})`;
  const cityOptions = useMemo(
    () => CITIES.map((city) => ({ value: city, label: td(`cities.${city}`) })),
    [td],
  );
  const districtOptions = useMemo(
    () =>
      districtsFor(draft.city).map((district) => ({
        value: district,
        label: td(`districts.${district}`),
      })),
    [draft.city, td],
  );

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <p className="text-sm font-medium text-ink">{t("city")}</p>
        <Select
          aria-label={t("city")}
          options={cityOptions}
          value={draft.city}
          placeholder={t("city")}
          onValueChange={(value) => {
            if (isCityId(value)) onChange({ city: value as CityId });
          }}
        />
      </div>
      <div className="space-y-1.5">
        <p className="text-sm font-medium text-ink">{t("district")}</p>
        <Select
          aria-label={t("district")}
          options={districtOptions}
          value={draft.district}
          placeholder={t("district")}
          onValueChange={(value) => onChange({ district: value as District })}
        />
      </div>
      <Input
        label={t("address")}
        placeholder={t("placeholders.address")}
        value={draft.address ?? ""}
        onChange={(event) => onChange({ address: event.target.value })}
      />
      <Input
        label={optionalLabel(t("complex"))}
        placeholder={t("placeholders.complex")}
        value={draft.complex ?? ""}
        onChange={(event) => onChange({ complex: event.target.value })}
      />
    </div>
  );
}
