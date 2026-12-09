"use client";

import { useState } from "react";
import { toast } from "sonner";
import type { AdminSessionDTO } from "@core/shared-types";
import { ConfirmDialog } from "@/components/console/ConfirmDialog";
import { Panel } from "@/components/console/Panel";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { messageOf } from "@/lib/api-error";
import { bffJson } from "@/lib/bff-client";
import { formatDateTime, formatRelative } from "@/lib/format";

export function SessionsCard({ initial }: { initial: AdminSessionDTO[] }) {
  const [sessions, setSessions] = useState(initial);
  const [pending, setPending] = useState<string | null>(null);
  const [revokeAll, setRevokeAll] = useState(false);
  const [loading, setLoading] = useState(false);

  async function revoke(id: string, current: boolean) {
    setPending(id);
    try {
      await bffJson(`auth/sessions/${id}/revoke`, { method: "POST" });
      if (current) {
        window.location.assign("/login");
        return;
      }
      setSessions((rows) => rows.filter((row) => row.id !== id));
      toast.success("Session revoked");
    } catch (error) {
      toast.error(messageOf(error, "Could not revoke the session"));
    } finally {
      setPending(null);
    }
  }

  async function revokeOthers() {
    setLoading(true);
    try {
      await bffJson("auth/sessions/revoke-all", { method: "POST" });
      setSessions((rows) => rows.filter((row) => row.current));
      setRevokeAll(false);
      toast.success("Other sessions revoked");
    } catch (error) {
      toast.error(messageOf(error, "Could not revoke sessions"));
    } finally {
      setLoading(false);
    }
  }

  return (
    <Panel
      title="Sessions"
      description="Active console sessions for this account."
      action={<Button size="sm" variant="secondary" onClick={() => setRevokeAll(true)}>Revoke others</Button>}
    >
      {sessions.length === 0 ? <p className="text-sm text-muted">No sessions found.</p> : (
        <ul>
          {sessions.map((session) => (
            <li key={session.id} className="flex items-center justify-between gap-3 border-b border-border py-3 last:border-b-0">
              <div className="min-w-0">
                <p className="flex items-center gap-2 text-sm font-medium text-ink">
                  {session.ip ?? "Unknown IP"}
                  {session.current ? <Badge tone="primary">This device</Badge> : null}
                </p>
                <p className="truncate text-xs text-muted" title={formatDateTime(session.lastUsedAt)}>
                  {session.userAgent ?? "Unknown browser"} · {formatRelative(session.lastUsedAt)}
                </p>
              </div>
              <Button size="sm" variant="ghost" loading={pending === session.id} onClick={() => void revoke(session.id, session.current)}>
                Revoke
              </Button>
            </li>
          ))}
        </ul>
      )}
      <ConfirmDialog
        open={revokeAll}
        onOpenChange={setRevokeAll}
        title="Revoke other sessions"
        description="Every console session except this one will be signed out."
        confirmLabel="Revoke others"
        danger
        loading={loading}
        onConfirm={() => void revokeOthers()}
      />
    </Panel>
  );
}
