"use client";

import { useState } from "react";
import type { AdminBulkResult, AdminListingListItem, BotListingStatus } from "@core/shared-types";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/console/ConfirmDialog";
import { ReasonDialog } from "@/components/console/ReasonDialog";
import { Button } from "@/components/ui/Button";
import { messageOf } from "@/lib/api-error";
import { bffJson } from "@/lib/bff-client";
import { readBulk } from "@/lib/readers";

type Action = "approve" | "reject" | "withdraw" | "delete";

const NEXT: Record<Action, BotListingStatus | "deleted"> = {
  approve: "PUBLISHING",
  reject: "REJECTED",
  withdraw: "WITHDRAWN",
  delete: "deleted",
};

export function BulkBar({
  ids,
  onClear,
  onResult,
}: {
  ids: string[];
  onClear: () => void;
  onResult: (action: Action, result: AdminBulkResult) => void;
}) {
  const [reasonOpen, setReasonOpen] = useState(false);
  const [confirm, setConfirm] = useState<Exclude<Action, "approve" | "reject"> | null>(null);
  const [loading, setLoading] = useState(false);
  const tooMany = ids.length > 20;

  async function run(action: Action, reason?: string) {
    setLoading(true);
    try {
      const result = readBulk(await bffJson<unknown>("listings/bulk", {
        method: "POST",
        body: JSON.stringify({ ids: ids.slice(0, 20), action, reason }),
      }));
      if (!result) throw new Error("Bulk result was not usable");
      onResult(action, result);
      const failed = result.failed.length;
      toast.success(`${NEXT[action] === "deleted" ? "Deleted" : "Updated"} ${result.ok.length}${failed ? `, ${failed} failed` : ""}`);
      if (failed === 0) onClear();
      setReasonOpen(false);
      setConfirm(null);
    } catch (error) {
      toast.error(messageOf(error, "Bulk action failed"));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="sticky bottom-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-surface px-4 py-3 shadow-float">
      <p className="text-sm font-medium text-ink">{ids.length} selected{tooMany ? " · first 20 will be used" : ""}</p>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" disabled={ids.length === 0 || loading} loading={loading} onClick={() => void run("approve")}>Approve</Button>
        <Button size="sm" variant="danger" disabled={ids.length === 0 || loading} onClick={() => setReasonOpen(true)}>Reject</Button>
        <Button size="sm" variant="secondary" disabled={ids.length === 0 || loading} onClick={() => setConfirm("withdraw")}>Withdraw</Button>
        <Button size="sm" variant="secondary" disabled={ids.length === 0 || loading} onClick={() => setConfirm("delete")}>Delete</Button>
        <Button size="sm" variant="ghost" onClick={onClear}>Clear</Button>
      </div>
      <ReasonDialog open={reasonOpen} onOpenChange={setReasonOpen} title="Reject selected listings" description="The same reason is sent to each landlord." loading={loading} onSubmit={(reason) => void run("reject", reason)} />
      <ConfirmDialog
        open={confirm !== null}
        onOpenChange={(open) => { if (!open) setConfirm(null); }}
        title={confirm === "delete" ? "Delete selected listings" : "Withdraw selected listings"}
        description={confirm === "delete" ? "Deleted listings leave the public site." : "Withdrawn listings are removed from the channel."}
        confirmLabel={confirm === "delete" ? "Delete" : "Withdraw"}
        danger={confirm === "delete"}
        loading={loading}
        onConfirm={() => { if (confirm) void run(confirm); }}
      />
    </div>
  );
}

export type { Action as BulkAction };
