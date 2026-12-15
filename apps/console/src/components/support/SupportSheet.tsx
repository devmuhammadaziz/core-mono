"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import type { SupportMessageRow } from "@/app/(console)/support/page";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Sheet, SheetContent } from "@/components/ui/Sheet";
import { Textarea } from "@/components/ui/Textarea";
import { StatusPill } from "@/components/console/StatusPill";
import { messageOf } from "@/lib/api-error";
import { bffJson } from "@/lib/bff-client";
import { formatDateTime } from "@/lib/format";

function canReplyTo(row: SupportMessageRow): boolean {
  return typeof row.telegramChatId === "number" || typeof row.telegramId === "number";
}

export function SupportSheet({
  message,
  open,
  onOpenChange,
  onUpdated,
}: {
  message: SupportMessageRow | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onUpdated: (row: SupportMessageRow) => void;
}) {
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState<"reply" | "resolve" | null>(null);

  useEffect(() => setDraft(""), [message?.id]);

  if (!message) return null;

  const canReply = canReplyTo(message);
  const showReplyForm = canReply && !message.adminReply;

  async function reply() {
    const text = draft.trim();
    if (text.length < 1) {
      toast.error("Write a reply first");
      return;
    }
    setBusy("reply");
    try {
      const res = await bffJson<{ data: SupportMessageRow }>(`support-messages/${message.id}/reply`, {
        method: "POST",
        body: JSON.stringify({ message: text }),
      });
      onUpdated({ ...message, ...res.data });
      setDraft("");
      toast.success("Reply sent to Telegram");
    } catch (error) {
      toast.error(messageOf(error, "Could not send reply"));
    } finally {
      setBusy(null);
    }
  }

  async function resolve() {
    setBusy("resolve");
    try {
      await bffJson(`support-messages/${message.id}/resolve`, { method: "POST" });
      onUpdated({
        ...message,
        status: "resolved",
        resolvedAt: new Date().toISOString(),
      });
      toast.success("Marked resolved");
    } catch (error) {
      toast.error(messageOf(error, "Could not resolve"));
    } finally {
      setBusy(null);
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        title={message.name?.trim() || "Support message"}
        description="Full message, Telegram identity, and reply from console only."
      >
        <div className="flex flex-col gap-5 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <StatusPill tone={message.status === "open" ? "pending" : "neutral"}>
              {message.status === "open" ? "Open" : "Resolved"}
            </StatusPill>
            <Badge tone={message.source === "telegram" ? "primary" : "neutral"}>
              {message.source === "telegram" ? "Telegram bot" : "Website"}
            </Badge>
            <span className="text-xs uppercase tracking-wide text-muted">{message.reason}</span>
          </div>

          <p className="text-muted">Received {formatDateTime(message.createdAt)}</p>

          <dl className="grid gap-2 rounded-[12px] border border-border bg-canvas p-3 text-xs sm:grid-cols-2">
            {message.telegramId != null ? (
              <div>
                <dt className="text-muted">Telegram ID</dt>
                <dd className="mt-0.5 font-medium tabular-nums text-ink">{message.telegramId}</dd>
              </div>
            ) : null}
            {message.telegramUsername ? (
              <div>
                <dt className="text-muted">Username</dt>
                <dd className="mt-0.5 font-medium text-ink">@{message.telegramUsername}</dd>
              </div>
            ) : null}
            {message.telegramChatId != null ? (
              <div>
                <dt className="text-muted">Chat ID</dt>
                <dd className="mt-0.5 font-medium tabular-nums text-ink">{message.telegramChatId}</dd>
              </div>
            ) : null}
            {message.phone ? (
              <div>
                <dt className="text-muted">Phone</dt>
                <dd className="mt-0.5 font-medium text-ink">{message.phone}</dd>
              </div>
            ) : null}
            {message.userId ? (
              <div className="sm:col-span-2">
                <dt className="text-muted">User ID</dt>
                <dd className="mt-0.5 break-all font-mono text-ink">{message.userId}</dd>
              </div>
            ) : null}
          </dl>

          <div>
            <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted">Message</p>
            <p className="whitespace-pre-wrap rounded-[12px] border border-border bg-surface px-3 py-3 text-[15px] leading-6 text-ink">
              {message.message}
            </p>
          </div>

          {message.adminReply ? (
            <div>
              <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted">Admin reply</p>
              <p className="whitespace-pre-wrap rounded-[12px] bg-canvas px-3 py-3 text-[15px] leading-6 text-ink">
                {message.adminReply}
              </p>
              {message.repliedAt ? (
                <p className="mt-1.5 text-xs text-muted">{formatDateTime(message.repliedAt)}</p>
              ) : null}
            </div>
          ) : null}

          {showReplyForm ? (
            <div className="flex flex-col gap-3 border-t border-border pt-4">
              <Textarea
                label="Reply in Telegram"
                value={draft}
                maxLength={2000}
                onChange={(event) => setDraft(event.target.value)}
                placeholder="Write a reply — sent to the user in the bot chat"
              />
              <div className="flex flex-wrap gap-2">
                <Button type="button" size="sm" loading={busy === "reply"} onClick={() => void reply()}>
                  Send reply
                </Button>
                {message.status === "open" ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    loading={busy === "resolve"}
                    onClick={() => void resolve()}
                  >
                    Resolve without reply
                  </Button>
                ) : null}
              </div>
            </div>
          ) : null}

          {!canReply && message.status === "open" ? (
            <div className="border-t border-border pt-4">
              <p className="mb-3 text-sm text-muted">No Telegram chat linked — resolve only.</p>
              <Button type="button" size="sm" variant="secondary" loading={busy === "resolve"} onClick={() => void resolve()}>
                Resolve
              </Button>
            </div>
          ) : null}
        </div>
      </SheetContent>
    </Sheet>
  );
}
