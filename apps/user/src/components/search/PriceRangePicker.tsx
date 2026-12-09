"use client";

import { useTranslations } from "next-intl";
import { PRICE_MAX, PRICE_MIN, PRICE_PRESETS, PRICE_STEP } from "@/lib/constants";
import { formatPrice } from "@/lib/format";
import { Chip } from "@/components/ui/Chip";
import { PriceInput } from "@/components/ui/PriceInput";
import { Slider } from "@/components/ui/Slider";

type Props = {
  priceMin: number;
  priceMax: number;
  onChange: (next: { priceMin: number; priceMax: number }) => void;
};

export function PriceRangePicker({ priceMin, priceMax, onChange }: Props) {
  const t = useTranslations("home");

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3">
        <PriceInput
          label={t("priceFrom")}
          value={priceMin}
          onChange={(v) =>
            onChange({
              priceMin: typeof v === "number" ? v : PRICE_MIN,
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
              priceMax: typeof v === "number" ? v : PRICE_MAX,
            })
          }
        />
      </div>
      <div className="px-1">
        <Slider
          value={[priceMin, priceMax]}
          min={PRICE_MIN}
          max={PRICE_MAX}
          step={PRICE_STEP}
          onValueChange={([min, max]) =>
            onChange({ priceMin: min ?? PRICE_MIN, priceMax: max ?? PRICE_MAX })
          }
          aria-label={t("price")}
        />
      </div>
      <div className="flex flex-wrap gap-2">
        {PRICE_PRESETS.map((preset) => (
          <Chip
            key={preset}
            selected={priceMax === preset && priceMin === PRICE_MIN}
            onClick={() => onChange({ priceMin: PRICE_MIN, priceMax: preset })}
          >
            {t("priceUpTo", { price: formatPrice(preset) })}
          </Chip>
        ))}
      </div>
    </div>
  );
}
