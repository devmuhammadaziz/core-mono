"use client";

import type { BroadcastAudience, BroadcastPreviewDTO } from "@core/shared-types";
import { BROADCAST_AUDIENCES } from "@core/shared-types";
import { formatNumber } from "@/lib/format";
import { AUDIENCE_HINT, AUDIENCE_LABEL } from "@/lib/labels";
import { cn } from "@/lib/cn";

export function AudienceBuilder({
  value,
  onChange,
  preview,
  syncing,
  disabled,
}: {
  value: BroadcastAudience;
  onChange: (value: BroadcastAudience) => void;
  preview: BroadcastPreviewDTO | null;
  syncing: boolean;
  disabled?: boolean;
}) {
  return (
    <div className="flex flex-col gap-2">
      {BROADCAST_AUDIENCES.map((audience) => (
        <button
          key={audience}
          type="button"
          disabled={disabled}
          aria-pressed={value === audience}
          onClick={() => onChange(audience)}
          className={cn(
            "rounded-[12px] border px-3 py-2 text-left",
            value === audience ? "border-primary bg-primary-soft" : "border-border bg-surface hover:border-muted",
          )}
        >
          <span className="block text-sm font-semibold text-ink">{AUDIENCE_LABEL[audience]}</span>
          <span className="mt-0.5 block text-xs text-muted">{AUDIENCE_HINT[audience]}</span>
        </button>
      ))}
      <p className="text-sm font-medium text-ink">
        {syncing ? "Updating the live count…" : preview ? `${formatNumber(preview.count)} recipients` : "The count updates after the draft saves."}
      </p>
      {preview && preview.sample.length > 0 ? (
        <ul className="text-sm text-muted">
          {preview.sample.slice(0, 5).map((person) => (
            <li key={person.id} className="truncate">{person.label}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
