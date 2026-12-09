"use client";

import { useState } from "react";
import type { AdminListingDetailDTO, AuditLogDTO, BotListingStatus } from "@core/shared-types";
import { StatusPill, type StatusTone } from "@/components/console/StatusPill";
import { useReveal } from "@/components/console/useReveal";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { formatDateTime, formatTenge } from "@/lib/format";
import { LISTING_STATUS_LABEL, cityLabel, titleLabel } from "@/lib/labels";

const TONE: Record<BotListingStatus, StatusTone> = {
  PENDING_REVIEW: "pending",
  PUBLISHING: "publishing",
  ACTIVE: "success",
  REJECTED: "danger",
  WITHDRAWN: "neutral",
  EXPIRED: "neutral",
};

export function ListingOverview({ listing }: { listing: AdminListingDetailDTO }) {
  const rows = [
    ["Deal", titleLabel(listing.dealType)],
    ["Type", titleLabel(listing.propertyType)],
    ["City", cityLabel(listing.city)],
    ["District", titleLabel(listing.district)],
    ["Price", formatTenge(listing.price)],
    ["Deposit", listing.deposit === undefined ? "—" : formatTenge(listing.deposit)],
    ["Created", formatDateTime(listing.createdAt)],
    ["Published", formatDateTime(listing.publishedAt)],
    ["Expires", formatDateTime(listing.expiresAt)],
  ];
  return (
    <div className="flex flex-col gap-3">
      <StatusPill tone={TONE[listing.status]}>{LISTING_STATUS_LABEL[listing.status]}</StatusPill>
      <p className="text-sm text-ink">{listing.address}</p>
      <dl className="grid grid-cols-2 gap-3">
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt className="text-xs text-muted">{label}</dt>
            <dd className="text-sm font-medium text-ink">{value}</dd>
          </div>
        ))}
      </dl>
      {listing.description ? <p className="whitespace-pre-wrap text-sm text-ink">{listing.description}</p> : null}
      {listing.rejectReason ? <p className="text-sm text-danger">Rejected: {listing.rejectReason}</p> : null}
      {listing.moderatedBy ? <p className="text-xs text-muted">Moderated by {listing.moderatedBy} · {formatDateTime(listing.moderatedAt)}</p> : null}
    </div>
  );
}

export function ListingPhotos({ id, count }: { id: string; count: number }) {
  if (count === 0) return <p className="text-sm text-muted">This listing has no photos.</p>;
  return (
    <div className="grid grid-cols-2 gap-2">
      {Array.from({ length: count }, (_, index) => (
        <Photo key={index} src={`/api/bff/media/listings/${id}/${index}`} label={`Photo ${index + 1}`} />
      ))}
    </div>
  );
}

function Photo({ src, label }: { src: string; label: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return <div className="flex aspect-[4/3] items-center justify-center rounded-[12px] bg-canvas text-xs text-muted">{label} unavailable</div>;
  }
  return <img src={src} alt={label} className="aspect-[4/3] w-full rounded-[12px] object-cover" onError={() => setFailed(true)} />;
}

export function ListingOwner({ listing }: { listing: AdminListingDetailDTO }) {
  const reveal = useReveal(`listings/${listing.id}/reveal-phone`);
  return (
    <div className="flex flex-col gap-3 text-sm">
      <p className="font-medium text-ink">{listing.authorName}</p>
      <p className="text-muted">Telegram {listing.authorTelegramId}</p>
      {listing.authorBlocked ? <Badge tone="danger">Blocked</Badge> : <Badge tone="success">Active</Badge>}
      <p className="font-medium tabular-nums text-ink">{reveal.phone ?? listing.contactPhoneMasked}</p>
      <Button className="self-start" size="sm" variant="secondary" loading={reveal.loading} onClick={() => void reveal.reveal()}>
        {reveal.phone ? "Shown for 10 seconds" : "Reveal phone"}
      </Button>
    </div>
  );
}

export function ListingHistory({ events, loading, error }: { events: AuditLogDTO[]; loading: boolean; error?: boolean }) {
  if (loading) return <p className="text-sm text-muted">Loading history…</p>;
  if (error) return <p className="text-sm text-danger">Could not load history.</p>;
  if (events.length === 0) return <p className="text-sm text-muted">No moderation events for this listing.</p>;
  return (
    <ul>
      {events.map((event) => (
        <li key={event.id} className="border-b border-border py-2 text-sm last:border-b-0">
          <p className="font-medium text-ink">{event.action}</p>
          <p className="text-xs text-muted">{event.actorName} · {formatDateTime(event.at)}</p>
        </li>
      ))}
    </ul>
  );
}
