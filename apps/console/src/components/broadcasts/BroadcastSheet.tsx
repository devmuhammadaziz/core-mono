"use client";

import { useEffect, useRef, useState } from "react";
import type { BroadcastAudience, BroadcastDTO, BroadcastPreviewDTO } from "@core/shared-types";
import { AudienceBuilder } from "@/components/broadcasts/AudienceBuilder";
import { BroadcastActions } from "@/components/broadcasts/BroadcastActions";
import { BroadcastEditor } from "@/components/broadcasts/BroadcastEditor";
import { Progress } from "@/components/ui/Progress";
import { Input } from "@/components/ui/Input";
import { Sheet, SheetContent } from "@/components/ui/Sheet";
import { messageOf } from "@/lib/api-error";
import { bffJson } from "@/lib/bff-client";
import { readEntity, readPreview } from "@/lib/readers";

export function BroadcastSheet({
  initial,
  open,
  onOpenChange,
  onSaved,
}: {
  initial: BroadcastDTO | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
}) {
  const [title, setTitle] = useState(initial?.title ?? "");
  const [body, setBody] = useState(initial?.bodyHtml ?? "");
  const [audience, setAudience] = useState<BroadcastAudience>(initial?.audience ?? "telegram");
  const [id, setId] = useState<string | null>(initial?.id ?? null);
  const [preview, setPreview] = useState<BroadcastPreviewDTO | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const idRef = useRef(id);
  const ticket = useRef(0);
  const chain = useRef(Promise.resolve());
  const editable = !initial || initial.status === "draft" || initial.status === "scheduled";
  const progress = initial && initial.targeted > 0 ? Math.round((initial.sent / initial.targeted) * 100) : 0;

  useEffect(() => {
    if (!open || !editable || title.trim().length === 0 || body.trim().length === 0) return;
    const handle = window.setTimeout(() => {
      void sync(title.trim(), body, audience);
    }, 700);
    return () => window.clearTimeout(handle);
  }, [audience, body, editable, open, title]);

  function sync(nextTitle: string, nextBody: string, nextAudience: BroadcastAudience) {
    const current = ++ticket.current;
    setSyncing(true);
    chain.current = chain.current.then(async () => {
      try {
        if (current !== ticket.current) return;
        const payload = { title: nextTitle, bodyHtml: nextBody, audience: nextAudience };
        const existing = idRef.current;
        const saved = readEntity<BroadcastDTO>(await bffJson<unknown>(existing ? `broadcasts/${existing}` : "broadcasts", {
          method: existing ? "PATCH" : "POST",
          body: JSON.stringify(payload),
        }));
        if (!saved) throw new Error("Broadcast was not usable");
        idRef.current = saved.id;
        if (current !== ticket.current) return;
        setId(saved.id);
        const count = readPreview(await bffJson<unknown>(`broadcasts/${saved.id}/preview-audience`, { method: "POST" }));
        if (current !== ticket.current) return;
        setPreview(count);
        setError(count ? null : "Audience preview was not usable");
        onSaved();
      } catch (err) {
        if (current !== ticket.current) return;
        setError(messageOf(err, "Could not save the draft"));
      } finally {
        if (current === ticket.current) setSyncing(false);
      }
    });
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent title={initial ? initial.title : "New broadcast"} description="Drafts save as you type. The recipient count comes from the audience preview.">
        <div className="flex flex-col gap-4">
          {initial && initial.targeted > 0 ? (
            <div>
              <div className="mb-1 flex justify-between text-xs text-muted">
                <span>{initial.sent} sent</span>
                <span>{initial.failed} failed · {initial.targeted} targeted</span>
              </div>
              <Progress value={progress} />
            </div>
          ) : null}
          <Input label="Title" value={title} maxLength={120} disabled={!editable} onChange={(event) => setTitle(event.target.value)} />
          <BroadcastEditor value={body} onChange={setBody} disabled={!editable} />
          <AudienceBuilder value={audience} onChange={setAudience} preview={preview} syncing={syncing} disabled={!editable} />
          {error ? <p className="text-sm text-danger" role="alert">{error}</p> : null}
          <BroadcastActions
            id={id}
            count={preview?.count ?? null}
            status={initial?.status}
            disabled={!editable && initial?.status !== "sending"}
            onDone={onSaved}
            onClose={() => onOpenChange(false)}
          />
        </div>
      </SheetContent>
    </Sheet>
  );
}
