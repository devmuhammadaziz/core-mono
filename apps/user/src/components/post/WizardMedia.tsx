"use client";

import { useState } from "react";
import { CloseCircle } from "iconsax-react";
import { useTranslations } from "next-intl";
import { MAX_PHOTOS, type DraftPhoto, type FlowDraft } from "@core/listing-flow";
import { PhoneInput } from "@/components/ui/PhoneInput";
import { Switch } from "@/components/ui/Switch";
import { Textarea } from "@/components/ui/Textarea";
import { apiOrigin } from "@/lib/public-listings";

type Props = {
  step: "photos" | "phone" | "description";
  draft: FlowDraft;
  onChange: (patch: Partial<FlowDraft>) => void;
};

export function WizardMedia({ step, draft, onChange }: Props) {
  const t = useTranslations("post");
  const optionalLabel = (text: string) => `${text} (${t("optionalMark")})`;
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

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
            disabled={uploading}
            className="sr-only"
            onChange={(event) => {
              void addPhotos(event.target.files, draft.photos, onChange, setUploading, setError, (key) =>
                t(key as "errors.uploadFailed"),
              );
              event.target.value = "";
            }}
          />
        </label>
        {uploading ? <p className="text-sm text-muted">{t("uploading")}</p> : null}
        {error ? <p className="text-sm text-danger">{error}</p> : null}
        <div className="grid grid-cols-3 gap-2">
          {draft.photos.map((photo, index) => (
            <div
              key={photo.mediaId}
              className="relative aspect-square overflow-hidden rounded-[12px] bg-canvas"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photo.previewUrl} alt="" className="h-full w-full object-cover" />
              <button
                type="button"
                className="absolute right-1 top-1 inline-flex size-11 items-center justify-center rounded-full bg-ink/70 text-white"
                aria-label={t("removePhoto")}
                onClick={() =>
                  onChange({ photos: draft.photos.filter((_, item) => item !== index) })
                }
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
  current: DraftPhoto[],
  onChange: (patch: Partial<FlowDraft>) => void,
  setUploading: (v: boolean) => void,
  setError: (v: string) => void,
  t: (key: string) => string,
) {
  if (!files?.length) return;
  setError("");
  setUploading(true);
  const next = [...current];
  const queue = Array.from(files).slice(0, Math.max(0, MAX_PHOTOS - next.length));

  try {
    for (let i = 0; i < queue.length; i += 3) {
      const batch = queue.slice(i, i + 3);
      const uploaded = await Promise.all(batch.map((file) => uploadOne(file)));
      next.push(...uploaded);
      onChange({ photos: [...next] });
    }
  } catch (caught) {
    const status = caught instanceof UploadError ? caught.status : 0;
    if (status === 413) setError(t("errors.fileTooLarge"));
    else if (status === 415) setError(t("errors.unsupportedMedia"));
    else if (status === 429) setError(t("errors.rateLimited"));
    else if (status === 503) setError(t("errors.storageUnavailable"));
    else setError(t("errors.uploadFailed"));
  } finally {
    setUploading(false);
  }
}

class UploadError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function uploadOne(file: File): Promise<DraftPhoto> {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    throw new UploadError(415, "unsupported");
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new UploadError(413, "too large");
  }
  const localPreview = URL.createObjectURL(file);
  const body = new FormData();
  body.append("file", file);
  const response = await fetch(`${apiOrigin()}/api/v1/media/upload`, {
    method: "POST",
    credentials: "include",
    headers: { "x-requested-with": "XMLHttpRequest" },
    body,
  });
  if (!response.ok) {
    URL.revokeObjectURL(localPreview);
    throw new UploadError(response.status, "upload failed");
  }
  const json: unknown = await response.json();
  const data =
    json && typeof json === "object" && "data" in json
      ? (json as { data: unknown }).data
      : null;
  const record = Array.isArray(data) ? data[0] : data;
  if (!record || typeof record !== "object") {
    URL.revokeObjectURL(localPreview);
    throw new UploadError(500, "bad upload response");
  }
  const row = record as Record<string, unknown>;
  const id =
    typeof row.id === "string"
      ? row.id
      : typeof row._id === "string"
        ? row._id
        : null;
  const variants = row.variants as Record<string, { url?: string } | undefined> | undefined;
  const remotePreview =
    (typeof variants?.card?.url === "string" && variants.card.url) ||
    (typeof variants?.full?.url === "string" && variants.full.url) ||
    (typeof variants?.thumb?.url === "string" && variants.thumb.url) ||
    "";
  if (!id) {
    URL.revokeObjectURL(localPreview);
    throw new UploadError(500, "bad upload response");
  }
  if (remotePreview) {
    URL.revokeObjectURL(localPreview);
    return { mediaId: id, previewUrl: remotePreview };
  }
  return { mediaId: id, previewUrl: localPreview };
}
