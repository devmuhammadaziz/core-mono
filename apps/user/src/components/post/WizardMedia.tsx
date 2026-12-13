"use client";

import { CloseCircle } from "iconsax-react";
import { useTranslations } from "next-intl";
import { MAX_PHOTOS, type FlowDraft } from "@core/listing-flow";
import { PhoneInput } from "@/components/ui/PhoneInput";
import { Switch } from "@/components/ui/Switch";
import { Textarea } from "@/components/ui/Textarea";
import { compressImage } from "@/lib/compress-image";

type Props = {
  step: "photos" | "phone" | "description";
  draft: FlowDraft;
  onChange: (patch: Partial<FlowDraft>) => void;
};

export function WizardMedia({ step, draft, onChange }: Props) {
  const t = useTranslations("post");
  const optionalLabel = (text: string) => `${text} (${t("optionalMark")})`;

  if (step === "photos") {
    return (
      <div className="space-y-4">
        <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-[16px] border border-dashed border-border bg-canvas px-4 py-10 text-center">
          <span className="font-semibold text-ink">{t("uploadPhotos")}</span>
          <span className="text-sm text-muted">{t("uploadHint")}</span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            className="sr-only"
            onChange={(event) => {
              void addPhotos(event.target.files, draft.photos, onChange);
              event.target.value = "";
            }}
          />
        </label>
        <div className="grid grid-cols-3 gap-2">
          {draft.photos.map((photo, index) => (
            <div key={`${index}-${photo.slice(0, 24)}`} className="relative aspect-square overflow-hidden rounded-[12px] bg-canvas">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photo} alt="" className="h-full w-full object-cover" />
              <button
                type="button"
                className="absolute right-1 top-1 inline-flex size-11 items-center justify-center rounded-full bg-ink/70 text-white"
                aria-label={t("removePhoto")}
                onClick={() => onChange({ photos: draft.photos.filter((_, item) => item !== index) })}
              >
                <CloseCircle size={20} color="currentColor" variant="Bold" />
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
    );
  }

  if (step === "phone") {
    return (
      <div className="space-y-4">
        <PhoneInput
          label={t("phone")}
          value={draft.contactPhone ?? ""}
          onChange={(value) => onChange({ contactPhone: value })}
        />
        <Switch
          layout="row"
          label={optionalLabel(t("whatsapp"))}
          checked={Boolean(draft.whatsapp)}
          onCheckedChange={(checked) => onChange({ whatsapp: checked === true })}
        />
      </div>
    );
  }

  return (
    <Textarea
      label={optionalLabel(t("description"))}
      maxLength={600}
      value={draft.description ?? ""}
      onChange={(event) => onChange({ description: event.target.value })}
      helper={t("descriptionHint")}
    />
  );
}

async function addPhotos(
  files: FileList | null,
  current: string[],
  onChange: (patch: Partial<FlowDraft>) => void,
) {
  if (!files) return;
  const next = [...current];
  for (const file of Array.from(files)) {
    if (next.length >= MAX_PHOTOS) break;
    if (!file.type.startsWith("image/")) continue;
    next.push(await compressImage(file));
  }
  onChange({ photos: next });
}
