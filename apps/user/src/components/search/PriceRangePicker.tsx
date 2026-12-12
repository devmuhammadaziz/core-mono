"use client";

import { useTranslations } from "next-intl";
import type { DealType } from "@core/shared-types";
import { priceBoundsForDeal } from "@/lib/constants";
import { formatPrice } from "@/lib/format";
import { Chip } from "@/components/ui/Chip";
import { PriceInput } from "@/components/ui/PriceInput";
import { Slider } from "@/components/ui/Slider";

type Props = {
  dealType?: DealType;
  priceMin: number;
  priceMax: number;
  onChange: (next: { priceMin: number; priceMax: number }) => void;
};

export function PriceRangePicker({
  dealType = "rent",
  priceMin,
  priceMax,
  onChange,
}: Props) {
  const t = useTranslations("home");
  const bounds = priceBoundsForDeal(dealType);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3">
        <PriceInput
          label={t("priceFrom")}
          value={priceMin}
          onChange={(v) =>
            onChange({
              priceMin: typeof v === "number" ? v : bounds.min,
              priceMax,
            })
          }
        />
        <PriceInput
          label={t("priceTo")}
          value={priceMax}
          onChange={(v) =>
            onChange({
              priceMin,
              priceMax: typeof v === "number" ? v : bounds.max,
            })
          }
        />
      </div>
      <div className="px-1">
        <Slider
          value={[priceMin, priceMax]}
          min={bounds.min}
          max={bounds.max}
          step={bounds.step}
          onValueChange={([min, max]) =>
            onChange({ priceMin: min ?? bounds.min, priceMax: max ?? bounds.max })
          }
          aria-label={t("price")}
        />
      </div>
      <div className="flex flex-wrap gap-2">
        {bounds.presets.map((preset) => (
          <Chip
            key={preset}
            selected={priceMax === preset && priceMin === bounds.min}
            onClick={() => onChange({ priceMin: bounds.min, priceMax: preset })}
          >
            {t("priceUpTo", { price: formatPrice(preset) })}
          </Chip>
        ))}
      </div>
    </div>
  );
}
