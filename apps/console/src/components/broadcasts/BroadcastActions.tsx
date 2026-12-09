"use client";

import { useState } from "react";
import { toast } from "sonner";
import type { BroadcastStatus } from "@core/shared-types";
import { messageOf } from "@/lib/api-error";
import { bffJson } from "@/lib/bff-client";
import { formatNumber } from "@/lib/format";
import { Button } from "@/components/ui/Button";
import { Dialog, DialogContent } from "@/components/ui/Dialog";
import { Input } from "@/components/ui/Input";

export function BroadcastActions({
  id,
  count,
  status,
  disabled,
  onDone,
  onClose,
}: {
  id: string | null;
  count: number | null;
  status?: BroadcastStatus;
  disabled?: boolean;
  onDone: () => void;
  onClose: () => void;
}) {
  const [telegramId, setTelegramId] = useState("");
  const [typed, setTyped] = useState("");
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<"test" | "send" | "cancel" | "delete" | null>(null);
  const ready = id !== null && !disabled;
  const matches = count !== null && count > 0 && typed.trim() === String(count);

  async function run(kind: "test" | "send" | "cancel" | "delete") {
    if (!id) return;
    setBusy(kind);
    try {
      if (kind === "test") {
        const recipient = Number(telegramId);
        if (!Number.isInteger(recipient) || recipient <= 0) {
          toast.error("Enter a numeric Telegram id");
          return;
        }
        await bffJson(`broadcasts/${id}/test`, { method: "POST", body: JSON.stringify({ telegramId: recipient }) });
        toast.success("Test queued");
      } else if (kind === "send") {
        await bffJson(`broadcasts/${id}/send`, { method: "POST", body: JSON.stringify({ confirmCount: count }) });
        toast.success(`Sending to ${formatNumber(count ?? 0)}`);
        setOpen(false);
      } else if (kind === "cancel") {
        await bffJson(`broadcasts/${id}/cancel`, { method: "POST" });
        toast.success("Broadcast cancelled");
      } else {
        await bffJson(`broadcasts/${id}`, { method: "DELETE" });
        toast.success("Draft deleted");
      }
      onDone();
      if (kind !== "test") onClose();
    } catch (error) {
      toast.error(messageOf(error, "Broadcast action failed"));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="flex flex-col gap-3 border-t border-border pt-4">
      <div className="flex items-end gap-2">
        <Input label="Test Telegram id" value={telegramId} inputMode="numeric" onChange={(event) => setTelegramId(event.target.value)} />
        <Button type="button" size="sm" variant="secondary" disabled={!ready} loading={busy === "test"} onClick={() => void run("test")}>
          Test send
        </Button>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="button" size="sm" disabled={!ready || count === null || count < 1} onClick={() => { setTyped(""); setOpen(true); }}>
          Send
        </Button>
        {status === "sending" || status === "scheduled" ? (
          <Button type="button" size="sm" variant="danger" disabled={!id} loading={busy === "cancel"} onClick={() => void run("cancel")}>
            Cancel
          </Button>
        ) : null}
        {status === "draft" ? (
          <Button type="button" size="sm" variant="ghost" disabled={!id} loading={busy === "delete"} onClick={() => void run("delete")}>
            Delete draft
          </Button>
        ) : null}
      </div>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title="Send this broadcast" description={`This reaches ${formatNumber(count ?? 0)} people. Type that count to confirm.`}>
          <Input label="Recipient count" value={typed} inputMode="numeric" onChange={(event) => setTyped(event.target.value)} />
          <div className="mt-4 flex justify-end gap-2">
            <Button type="button" size="sm" variant="secondary" onClick={() => setOpen(false)}>Back</Button>
            <Button type="button" size="sm" disabled={!matches} loading={busy === "send"} onClick={() => void run("send")}>
              Send now
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
