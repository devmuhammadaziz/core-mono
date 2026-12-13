"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import type { TelegramUserDTO } from "@core/shared-types";
import { ConfirmDialog } from "@/components/console/ConfirmDialog";
import { useReveal } from "@/components/console/useReveal";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Sheet, SheetContent } from "@/components/ui/Sheet";
import { Textarea } from "@/components/ui/Textarea";
import { messageOf } from "@/lib/api-error";
import { bffJson } from "@/lib/bff-client";
import { formatDateTime } from "@/lib/format";
import { readEntity } from "@/lib/readers";

export function displayName(user: TelegramUserDTO): string {
  const parts = [user.firstName, user.lastName].filter(Boolean);
  if (parts.length > 0) return parts.join(" ");
  if (user.name) return user.name;
  if (user.username) return `@${user.username}`;
  if (user.email) return user.email;
  if (typeof user.telegramId === "number") return `TG ${user.telegramId}`;
  return user.id;
}

export function UserSheet({
  user,
  open,
  onOpenChange,
  onUpdated,
}: {
  user: TelegramUserDTO | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onUpdated: (user: TelegramUserDTO) => void;
}) {
  const reveal = useReveal(user ? `users/${user.id}/reveal-phone` : null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState<"block" | "notify" | null>(null);
  const [confirm, setConfirm] = useState(false);

  useEffect(() => setMessage(""), [user?.id]);

  if (!user) return null;

  async function toggleBlock() {
    setBusy("block");
    try {
      const updated = readEntity<TelegramUserDTO>(await bffJson<unknown>(`users/${user?.id}`, {
        method: "PATCH",
        body: JSON.stringify({ isBlocked: !user?.isBlocked }),
      }));
      if (!updated) throw new Error("User was not usable");
      onUpdated(updated);
      setConfirm(false);
      toast.success(updated.isBlocked ? "User blocked" : "User unblocked");
    } catch (error) {
      toast.error(messageOf(error, "Could not update the user"));
    } finally {
      setBusy(null);
    }
  }

  async function notify() {
    const text = message.trim();
    if (!text || !user) return;
    setBusy("notify");
    try {
      await bffJson(`users/${user.id}/notify`, { method: "POST", body: JSON.stringify({ message: text }) });
      setMessage("");
      toast.success("Notification queued");
    } catch (error) {
      toast.error(messageOf(error, "Could not notify the user"));
    } finally {
      setBusy(null);
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent title={displayName(user)} description="Account details, phone reveal, block, and Telegram note when linked.">
        <div className="flex flex-col gap-4 text-sm">
          <p className="text-muted">
            Source {user.source === "google" ? "Google" : user.source === "telegram" ? "Telegram" : "Web"}
            {user.googleLinked ? " · Google linked" : ""}
            {typeof user.telegramId === "number" ? ` · TG ${user.telegramId}` : ""}
            {user.username ? ` · @${user.username}` : ""}
            {user.email ? ` · ${user.email}` : ""}
          </p>
          <p className="text-muted">
            {user.language === "kk" ? "Kazakh" : user.language === "en" ? "English" : "Russian"} · {user.listingsCount} listings
          </p>
          <p className="text-muted">Registered {formatDateTime(user.registeredAt ?? user.createdAt)}</p>
          <p className="text-muted">Last seen {formatDateTime(user.lastSeenAt)}</p>
          {user.isBlocked ? <Badge tone="danger">Blocked</Badge> : <Badge tone="success">Active</Badge>}
          <p className="font-medium tabular-nums text-ink">{reveal.phone ?? user.phone ?? "No phone"}</p>
          {user.phone ? (
            <Button className="self-start" size="sm" variant="secondary" loading={reveal.loading} onClick={() => void reveal.reveal()}>
              {reveal.phone ? "Shown for 10 seconds" : "Reveal phone"}
            </Button>
          ) : null}
          <Button className="self-start" size="sm" variant={user.isBlocked ? "secondary" : "danger"} onClick={() => setConfirm(true)}>
            {user.isBlocked ? "Unblock" : "Block"}
          </Button>
          {typeof user.telegramId === "number" ? (
            <>
              <Textarea label="Notification" value={message} maxLength={1000} onChange={(event) => setMessage(event.target.value)} placeholder="Message sent through the bot" />
              <Button className="self-start" size="sm" disabled={message.trim().length === 0} loading={busy === "notify"} onClick={() => void notify()}>
                Send notification
              </Button>
            </>
          ) : (
            <p className="text-sm text-muted">Telegram notifications need a linked Telegram account.</p>
          )}
        </div>
        <ConfirmDialog
          open={confirm}
          onOpenChange={setConfirm}
          title={user.isBlocked ? "Unblock this user" : "Block this user"}
          description={user.isBlocked ? "They can use the bot again." : "They will not be able to use the bot."}
          confirmLabel={user.isBlocked ? "Unblock" : "Block"}
          danger={!user.isBlocked}
          loading={busy === "block"}
          onConfirm={() => void toggleBlock()}
        />
      </SheetContent>
    </Sheet>
  );
}
