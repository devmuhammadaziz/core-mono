"use client";

import { useTranslations } from "next-intl";
import {
  AMENITIES_APARTMENT,
  APARTMENT_ROOMS,
  APPLIANCES,
  AUDIENCE,
  BARGAIN,
  BATHROOMS,
  BUILDING_TYPES,
  COMMERCIAL_AMENITIES,
  COMMERCIAL_TYPES,
  COMMUNICATIONS,
  CONDITIONS,
  DOCUMENTS,
  ENCUMBRANCE,
  FURNISHED,
  HEATING,
  HOUSE_EXTRAS,
  HOUSE_FLOORS,
  LAND_ACT,
  LAND_COMMUNICATIONS,
  LAND_PURPOSE,
  MIN_TERM,
  MORTGAGE,
  PETS,
  ROOM_AMENITIES,
  ROOM_CHOICES,
  WALL_MATERIALS,
  YES_NO,
  type FlowDraft,
} from "@core/listing-flow";
import { Input } from "@/components/ui/Input";
import { PriceInput } from "@/components/ui/PriceInput";
import { ToggleGroup } from "@/components/ui/ToggleGroup";

type Props = {
  step: "details" | "terms";
  draft: FlowDraft;
  onChange: (patch: Partial<FlowDraft>) => void;
};

function setDetail(draft: FlowDraft, key: string, value: unknown): Partial<FlowDraft> {
  return { details: { ...draft.details, [key]: value } };
}

function displayNum(value: unknown): string {
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  if (typeof value === "string") return value;
  return "";
}

/** Keeps in-progress decimals like "2." / "2," so float typing works. */
function parseDecimal(raw: string): number | string | undefined {
  const normalized = raw.trim().replace(",", ".");
  if (!normalized) return undefined;
  if (!/^\d*\.?\d*$/.test(normalized)) return undefined;
  if (normalized === "." || normalized.endsWith(".")) return normalized;
  const value = Number(normalized);
  return Number.isFinite(value) ? value : undefined;
}

function parseInteger(raw: string): number | undefined {
  const digits = raw.trim().replace(/\D/g, "");
  if (!digits) return undefined;
  const value = Number(digits);
  return Number.isInteger(value) ? value : undefined;
}

function setDecimal(draft: FlowDraft, key: string, raw: string): Partial<FlowDraft> {
  if (!raw.trim()) return setDetail(draft, key, undefined);
  const next = parseDecimal(raw);
  if (next === undefined) return {};
  return setDetail(draft, key, next);
}

function setInteger(draft: FlowDraft, key: string, raw: string): Partial<FlowDraft> {
  if (!raw.trim()) return setDetail(draft, key, undefined);
  const next = parseInteger(raw);
  if (next === undefined) return {};
  return setDetail(draft, key, next);
}

function toggleMulti(draft: FlowDraft, key: string, id: string): Partial<FlowDraft> {
  const current = Array.isArray(draft.details[key])
    ? (draft.details[key] as string[]).filter((item) => typeof item === "string")
    : [];
  const next = current.includes(id) ? current.filter((item) => item !== id) : [...current, id];
  return setDetail(draft, key, next);
}

function ChoiceRow({
  label,
  value,
  options,
  onPick,
}: {
  label: string;
  value?: string;
  options: Array<{ value: string; label: string }>;
  onPick: (value: string) => void;
}) {
  return (
    <div className="space-y-1.5">
      <p className="text-sm font-medium text-ink">{label}</p>
      <ToggleGroup
        type="single"
        value={value}
        onValueChange={(next) => {
          if (typeof next === "string" && next) onPick(next);
        }}
        options={options}
      />
    </div>
  );
}

function MultiRow({
  label,
  selected,
  options,
  onToggle,
}: {
  label: string;
  selected: string[];
  options: Array<{ value: string; label: string }>;
  onToggle: (value: string) => void;
}) {
  return (
    <div className="space-y-1.5">
      <p className="text-sm font-medium text-ink">{label}</p>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => {
          const active = selected.includes(option.value);
          return (
            <button
              key={option.value}
              type="button"
              className={
                active
                  ? "h-10 whitespace-nowrap rounded-full bg-primary-soft px-4 text-sm font-semibold text-primary"
                  : "h-10 whitespace-nowrap rounded-full border border-border bg-surface px-4 text-sm font-medium text-ink"
              }
              onClick={() => onToggle(option.value)}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function WizardDetails({ step, draft, onChange }: Props) {
  const t = useTranslations("post");
  const prop = draft.propertyType;
  const deal = draft.dealType;
  const details = draft.details;

  const label = (group: string, id: string) => t(`choices.${group}.${id}`);
  const optionalLabel = (text: string) => `${text} (${t("optionalMark")})`;

  if (step === "terms") {
    return (
      <div className="space-y-5">
        <PriceInput
          label={deal === "sale" ? t("priceSale") : t("priceRent")}
          value={draft.price ?? ""}
          onChange={(value) => onChange({ price: typeof value === "number" && value > 0 ? value : undefined })}
        />
        {deal === "rent" ? (
          <>
            <PriceInput
              label={optionalLabel(t("deposit"))}
              value={draft.deposit ?? ""}
              onChange={(value) => onChange({ deposit: typeof value === "number" ? value : undefined })}
            />
            <ChoiceRow
              label={t("fields.min_term")}
              value={typeof details.min_term === "string" ? details.min_term : undefined}
              options={MIN_TERM.map((id) => ({ value: id, label: label("min_term", id) }))}
              onPick={(value) => onChange(setDetail(draft, "min_term", value))}
            />
            <ChoiceRow
              label={t("fields.utilities_included")}
              value={typeof details.utilities_included === "string" ? details.utilities_included : undefined}
              options={YES_NO.map((id) => ({ value: id, label: label("yes_no", id) }))}
              onPick={(value) => onChange(setDetail(draft, "utilities_included", value))}
            />
            {prop !== "commercial" && prop !== "room" ? (
              <ChoiceRow
                label={t("fields.pets")}
                value={typeof details.pets === "string" ? details.pets : undefined}
                options={PETS.map((id) => ({ value: id, label: label("pets", id) }))}
                onPick={(value) => onChange(setDetail(draft, "pets", value))}
              />
            ) : null}
            {prop === "apartment" || prop === "house" ? (
              <ChoiceRow
                label={t("fields.children")}
                value={typeof details.children === "string" ? details.children : undefined}
                options={YES_NO.map((id) => ({ value: id, label: label("yes_no", id) }))}
                onPick={(value) => onChange(setDetail(draft, "children", value))}
              />
            ) : null}
            <div className="space-y-1.5">
              <p className="text-sm font-medium text-ink">{t("fields.available_from")}</p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  className={
                    details.available_from === "immediate"
                      ? "h-10 rounded-full bg-primary-soft px-4 text-sm font-semibold text-primary"
                      : "h-10 rounded-full border border-border px-4 text-sm font-medium text-ink"
                  }
                  onClick={() => onChange(setDetail(draft, "available_from", "immediate"))}
                >
                  {t("choices.available_from.immediate")}
                </button>
              </div>
              <Input
                label={optionalLabel(t("fields.available_from_date"))}
                type="text"
                inputMode="numeric"
                placeholder={t("placeholders.available_from_date")}
                value={
                  typeof details.available_from === "string" && details.available_from !== "immediate"
                    ? details.available_from
                    : ""
                }
                onChange={(event) => onChange(setDetail(draft, "available_from", event.target.value))}
              />
            </div>
          </>
        ) : (
          <>
            <ChoiceRow
              label={t("fields.bargain")}
              value={typeof details.bargain === "string" ? details.bargain : undefined}
              options={BARGAIN.map((id) => ({ value: id, label: label("bargain", id) }))}
              onPick={(value) => onChange(setDetail(draft, "bargain", value))}
            />
            {prop !== "land" ? (
              <ChoiceRow
                label={t("fields.documents")}
                value={typeof details.documents === "string" ? details.documents : undefined}
                options={DOCUMENTS.map((id) => ({ value: id, label: label("documents", id) }))}
                onPick={(value) => onChange(setDetail(draft, "documents", value))}
              />
            ) : null}
            <ChoiceRow
              label={t("fields.encumbrance")}
              value={typeof details.encumbrance === "string" ? details.encumbrance : undefined}
              options={ENCUMBRANCE.map((id) => ({ value: id, label: label("encumbrance", id) }))}
              onPick={(value) => onChange(setDetail(draft, "encumbrance", value))}
            />
            {prop === "apartment" || prop === "house" ? (
              <ChoiceRow
                label={t("fields.mortgage")}
                value={typeof details.mortgage === "string" ? details.mortgage : undefined}
                options={MORTGAGE.map((id) => ({ value: id, label: label("mortgage", id) }))}
                onPick={(value) => onChange(setDetail(draft, "mortgage", value))}
              />
            ) : null}
          </>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {prop === "apartment" ? (
        <>
          <ChoiceRow
            label={t("fields.rooms")}
            value={
              typeof details.rooms === "number"
                ? ROOM_CHOICES.find((item) => item.rooms === details.rooms)?.id
                : undefined
            }
            options={ROOM_CHOICES.map((item) => ({
              value: item.id,
              label: t(`choices.rooms.${item.id === "5+" ? "5plus" : item.id}` as "choices.rooms.studio"),
            }))}
            onPick={(value) => {
              const match = ROOM_CHOICES.find((item) => item.id === value);
              if (match) onChange(setDetail(draft, "rooms", match.rooms));
            }}
          />
          <Input
            label={t("fields.area_total")}
            inputMode="decimal"
            placeholder={t("placeholders.area")}
            value={displayNum(details.area_total)}
            onChange={(event) => onChange(setDecimal(draft, "area_total", event.target.value))}
          />
          <Input
            label={optionalLabel(t("fields.kitchen_area"))}
            inputMode="decimal"
            placeholder={t("placeholders.kitchen")}
            value={displayNum(details.kitchen_area)}
            onChange={(event) => onChange(setDecimal(draft, "kitchen_area", event.target.value))}
          />
          <Input
            label={t("fields.floor")}
            inputMode="numeric"
            placeholder={t("placeholders.floor")}
            value={displayNum(details.floor)}
            onChange={(event) => onChange(setInteger(draft, "floor", event.target.value))}
          />
          <Input
            label={t("fields.floors_total")}
            inputMode="numeric"
            placeholder={t("placeholders.floors_total")}
            value={displayNum(details.floors_total)}
            onChange={(event) => onChange(setInteger(draft, "floors_total", event.target.value))}
          />
          <ChoiceRow
            label={t("fields.building_type")}
            value={typeof details.building_type === "string" ? details.building_type : undefined}
            options={BUILDING_TYPES.map((id) => ({ value: id, label: label("building_type", id) }))}
            onPick={(value) => onChange(setDetail(draft, "building_type", value))}
          />
          <Input
            label={optionalLabel(t("fields.year_built"))}
            inputMode="numeric"
            placeholder={t("placeholders.year_built")}
            value={displayNum(details.year_built)}
            onChange={(event) => onChange(setInteger(draft, "year_built", event.target.value))}
          />
          <Input
            label={optionalLabel(t("fields.ceiling_height"))}
            inputMode="decimal"
            placeholder={t("placeholders.ceiling_height")}
            value={displayNum(details.ceiling_height)}
            onChange={(event) => onChange(setDecimal(draft, "ceiling_height", event.target.value))}
          />
          <ChoiceRow
            label={t("fields.condition")}
            value={typeof details.condition === "string" ? details.condition : undefined}
            options={CONDITIONS.map((id) => ({ value: id, label: label("condition", id) }))}
            onPick={(value) => onChange(setDetail(draft, "condition", value))}
          />
          <ChoiceRow
            label={t("fields.furnished")}
            value={typeof details.furnished === "string" ? details.furnished : undefined}
            options={FURNISHED.map((id) => ({ value: id, label: label("furnished", id) }))}
            onPick={(value) => onChange(setDetail(draft, "furnished", value))}
          />
          <MultiRow
            label={optionalLabel(t("fields.appliances"))}
            selected={Array.isArray(details.appliances) ? (details.appliances as string[]) : []}
            options={APPLIANCES.map((id) => ({ value: id, label: label("appliance", id) }))}
            onToggle={(value) => onChange(toggleMulti(draft, "appliances", value))}
          />
          <MultiRow
            label={optionalLabel(t("fields.amenities"))}
            selected={Array.isArray(details.amenities) ? (details.amenities as string[]) : []}
            options={AMENITIES_APARTMENT.map((id) => ({ value: id, label: label("amenity_apt", id) }))}
            onToggle={(value) => onChange(toggleMulti(draft, "amenities", value))}
          />
        </>
      ) : null}

      {prop === "house" ? (
        <>
          <Input
            label={t("fields.rooms_count")}
            inputMode="numeric"
            placeholder={t("placeholders.rooms_count")}
            value={displayNum(details.rooms_count)}
            onChange={(event) => onChange(setInteger(draft, "rooms_count", event.target.value))}
          />
          <Input
            label={t("fields.house_area")}
            inputMode="decimal"
            placeholder={t("placeholders.house_area")}
            value={displayNum(details.house_area)}
            onChange={(event) => onChange(setDecimal(draft, "house_area", event.target.value))}
          />
          <Input
            label={t("fields.land_area")}
            inputMode="decimal"
            placeholder={t("placeholders.land_area")}
            value={displayNum(details.land_area)}
            onChange={(event) => onChange(setDecimal(draft, "land_area", event.target.value))}
          />
          <ChoiceRow
            label={t("fields.floors_count")}
            value={typeof details.floors_count === "string" ? details.floors_count : undefined}
            options={HOUSE_FLOORS.map((id) => ({ value: id, label: label("house_floors", id) }))}
            onPick={(value) => onChange(setDetail(draft, "floors_count", value))}
          />
          <ChoiceRow
            label={t("fields.wall_material")}
            value={typeof details.wall_material === "string" ? details.wall_material : undefined}
            options={WALL_MATERIALS.map((id) => ({ value: id, label: label("wall_material", id) }))}
            onPick={(value) => onChange(setDetail(draft, "wall_material", value))}
          />
          <ChoiceRow
            label={t("fields.bathrooms")}
            value={typeof details.bathrooms === "string" ? details.bathrooms : undefined}
            options={BATHROOMS.map((id) => ({ value: id, label: label("bathrooms", id) }))}
            onPick={(value) => onChange(setDetail(draft, "bathrooms", value))}
          />
          <ChoiceRow
            label={t("fields.heating")}
            value={typeof details.heating === "string" ? details.heating : undefined}
            options={HEATING.map((id) => ({ value: id, label: label("heating", id) }))}
            onPick={(value) => onChange(setDetail(draft, "heating", value))}
          />
          <MultiRow
            label={t("fields.communications")}
            selected={Array.isArray(details.communications) ? (details.communications as string[]) : []}
            options={COMMUNICATIONS.map((id) => ({ value: id, label: label("communication", id) }))}
            onToggle={(value) => onChange(toggleMulti(draft, "communications", value))}
          />
          <MultiRow
            label={optionalLabel(t("fields.extras"))}
            selected={Array.isArray(details.extras) ? (details.extras as string[]) : []}
            options={HOUSE_EXTRAS.map((id) => ({ value: id, label: label("house_extra", id) }))}
            onToggle={(value) => onChange(toggleMulti(draft, "extras", value))}
          />
          <ChoiceRow
            label={t("fields.condition")}
            value={typeof details.condition === "string" ? details.condition : undefined}
            options={CONDITIONS.map((id) => ({ value: id, label: label("condition", id) }))}
            onPick={(value) => onChange(setDetail(draft, "condition", value))}
          />
          {deal === "rent" ? (
            <ChoiceRow
              label={t("fields.furnished")}
              value={typeof details.furnished === "string" ? details.furnished : undefined}
              options={FURNISHED.map((id) => ({ value: id, label: label("furnished", id) }))}
              onPick={(value) => onChange(setDetail(draft, "furnished", value))}
            />
          ) : null}
          <Input
            label={optionalLabel(t("fields.year_built"))}
            inputMode="numeric"
            placeholder={t("placeholders.year_built")}
            value={displayNum(details.year_built)}
            onChange={(event) => onChange(setInteger(draft, "year_built", event.target.value))}
          />
        </>
      ) : null}

      {prop === "room" ? (
        <>
          <Input
            label={t("fields.room_area")}
            inputMode="decimal"
            placeholder={t("placeholders.room_area")}
            value={displayNum(details.room_area)}
            onChange={(event) => onChange(setDecimal(draft, "room_area", event.target.value))}
          />
          <ChoiceRow
            label={t("fields.apartment_rooms")}
            value={typeof details.apartment_rooms === "string" ? details.apartment_rooms : undefined}
            options={APARTMENT_ROOMS.map((id) => ({ value: id, label: label("apartment_rooms", id) }))}
            onPick={(value) => onChange(setDetail(draft, "apartment_rooms", value))}
          />
          <Input
            label={t("fields.roommates")}
            inputMode="numeric"
            placeholder={t("placeholders.roommates")}
            value={displayNum(details.roommates)}
            onChange={(event) => onChange(setInteger(draft, "roommates", event.target.value))}
          />
          <ChoiceRow
            label={t("fields.audience")}
            value={typeof details.audience === "string" ? details.audience : undefined}
            options={AUDIENCE.map((id) => ({ value: id, label: label("audience", id) }))}
            onPick={(value) => onChange(setDetail(draft, "audience", value))}
          />
          <Input
            label={t("fields.floor")}
            inputMode="numeric"
            placeholder={t("placeholders.floor")}
            value={displayNum(details.floor)}
            onChange={(event) => onChange(setInteger(draft, "floor", event.target.value))}
          />
          <Input
            label={t("fields.floors_total")}
            inputMode="numeric"
            placeholder={t("placeholders.floors_total")}
            value={displayNum(details.floors_total)}
            onChange={(event) => onChange(setInteger(draft, "floors_total", event.target.value))}
          />
          <ChoiceRow
            label={t("fields.condition")}
            value={typeof details.condition === "string" ? details.condition : undefined}
            options={CONDITIONS.map((id) => ({ value: id, label: label("condition", id) }))}
            onPick={(value) => onChange(setDetail(draft, "condition", value))}
          />
          <ChoiceRow
            label={t("fields.furnished")}
            value={typeof details.furnished === "string" ? details.furnished : undefined}
            options={FURNISHED.map((id) => ({ value: id, label: label("furnished", id) }))}
            onPick={(value) => onChange(setDetail(draft, "furnished", value))}
          />
          <MultiRow
            label={optionalLabel(t("fields.amenities"))}
            selected={Array.isArray(details.amenities) ? (details.amenities as string[]) : []}
            options={ROOM_AMENITIES.map((id) => ({ value: id, label: label("room_amenity", id) }))}
            onToggle={(value) => onChange(toggleMulti(draft, "amenities", value))}
          />
        </>
      ) : null}

      {prop === "commercial" ? (
        <>
          <ChoiceRow
            label={t("fields.commercial_type")}
            value={typeof details.commercial_type === "string" ? details.commercial_type : undefined}
            options={COMMERCIAL_TYPES.map((id) => ({ value: id, label: label("commercial_type", id) }))}
            onPick={(value) => onChange(setDetail(draft, "commercial_type", value))}
          />
          <Input
            label={t("fields.area_total")}
            inputMode="decimal"
            placeholder={t("placeholders.area")}
            value={displayNum(details.area_total)}
            onChange={(event) => onChange(setDecimal(draft, "area_total", event.target.value))}
          />
          <Input
            label={t("fields.floor")}
            inputMode="numeric"
            placeholder={t("placeholders.floor")}
            value={displayNum(details.floor)}
            onChange={(event) => onChange(setInteger(draft, "floor", event.target.value))}
          />
          <ChoiceRow
            label={t("fields.separate_entrance")}
            value={typeof details.separate_entrance === "string" ? details.separate_entrance : undefined}
            options={YES_NO.map((id) => ({ value: id, label: label("yes_no", id) }))}
            onPick={(value) => onChange(setDetail(draft, "separate_entrance", value))}
          />
          <ChoiceRow
            label={t("fields.condition")}
            value={typeof details.condition === "string" ? details.condition : undefined}
            options={CONDITIONS.map((id) => ({ value: id, label: label("condition", id) }))}
            onPick={(value) => onChange(setDetail(draft, "condition", value))}
          />
          <MultiRow
            label={optionalLabel(t("fields.amenities"))}
            selected={Array.isArray(details.amenities) ? (details.amenities as string[]) : []}
            options={COMMERCIAL_AMENITIES.map((id) => ({
              value: id,
              label: label("commercial_amenity", id),
            }))}
            onToggle={(value) => onChange(toggleMulti(draft, "amenities", value))}
          />
        </>
      ) : null}

      {prop === "land" ? (
        <>
          <Input
            label={t("fields.land_area")}
            inputMode="decimal"
            placeholder={t("placeholders.land_area")}
            value={displayNum(details.land_area)}
            onChange={(event) => onChange(setDecimal(draft, "land_area", event.target.value))}
          />
          <ChoiceRow
            label={t("fields.land_purpose")}
            value={typeof details.land_purpose === "string" ? details.land_purpose : undefined}
            options={LAND_PURPOSE.map((id) => ({ value: id, label: label("land_purpose", id) }))}
            onPick={(value) => onChange(setDetail(draft, "land_purpose", value))}
          />
          <MultiRow
            label={optionalLabel(t("fields.communications"))}
            selected={
              Array.isArray(details.land_communications) ? (details.land_communications as string[]) : []
            }
            options={LAND_COMMUNICATIONS.map((id) => ({
              value: id,
              label: label("land_communication", id),
            }))}
            onToggle={(value) => onChange(toggleMulti(draft, "land_communications", value))}
          />
          <ChoiceRow
            label={t("fields.land_act")}
            value={typeof details.land_act === "string" ? details.land_act : undefined}
            options={LAND_ACT.map((id) => ({ value: id, label: label("land_act", id) }))}
            onPick={(value) => onChange(setDetail(draft, "land_act", value))}
          />
          <ChoiceRow
            label={t("fields.fenced")}
            value={typeof details.fenced === "string" ? details.fenced : undefined}
            options={YES_NO.map((id) => ({ value: id, label: label("yes_no", id) }))}
            onPick={(value) => onChange(setDetail(draft, "fenced", value))}
          />
        </>
      ) : null}
    </div>
  );
}
