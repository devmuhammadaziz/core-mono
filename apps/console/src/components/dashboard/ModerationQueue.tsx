"use client";

import { useState } from "react";
import { toast } from "sonner";
import type { AdminListingListItem } from "@core/shared-types";
import { ReasonDialog } from "@/components/console/ReasonDialog";
import { Panel } from "@/components/console/Panel";
import { Button } from "@/components/ui/Button";
import { messageOf } from "@/lib/api-error";
import { bffJson } from "@/lib/bff-client";
import { formatTenge } from "@/lib/format";
import { cityLabel } from "@/lib/labels";

export function ModerationQueue({ listings, onChanged }: { listings: AdminListingListItem[]; onChanged: () => void }) {
  const [reasonFor, setReasonFor] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  async function approve(id: string) {
    setBusy(id);
    try {
      await bffJson(`listings/${id}/approve`, { method: "POST" });
      toast.success("Approved");
      onChanged();
    } catch (error) {
      toast.error(messageOf(error, "Could not approve the listing"));
    } finally {
      setBusy(null);
    }
  }

  async function reject(reason: string) {
    if (!reasonFor) return;
    setBusy(reasonFor);
    try {
      await bffJson(`listings/${reasonFor}/reject`, { method: "POST", body: JSON.stringify({ reason }) });
      toast.success("Rejected");
      setReasonFor(null);
      onChanged();
    } catch (error) {
      toast.error(messageOf(error, "Could not reject the listing"));
    } finally {
      setBusy(null);
    }
  }

  return (
    <Panel title="Moderation queue" description="Oldest listings waiting for review.">
      {listings.length === 0 ? <p className="text-sm text-muted">Nothing is waiting.</p> : (
        <ul>
          {listings.map((listing) => (
            <li key={listing.id} className="flex items-center justify-between gap-3 border-b border-border py-3 last:border-b-0">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-ink">{listing.code}</p>
                <p className="truncate text-xs text-muted">{cityLabel(listing.city)} · {formatTenge(listing.price)}</p>
              </div>
              <div className="flex shrink-0 gap-2">
                <Button size="sm" loading={busy === listing.id} onClick={() => void approve(listing.id)}>Approve</Button>
                <Button size="sm" variant="danger" onClick={() => setReasonFor(listing.id)}>Reject</Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <ReasonDialog open={reasonFor !== null} onOpenChange={(open) => { if (!open) setReasonFor(null); }} title="Reject listing" description="The landlord receives this reason in Telegram." loading={busy !== null} onSubmit={(reason) => void reject(reason)} />
    </Panel>
  );
}
