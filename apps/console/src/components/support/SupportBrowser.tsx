"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { TickCircle } from "iconsax-react";
import { toast } from "sonner";
import { bffJson } from "@/lib/bff-client";
import { formatDateTime } from "@/lib/format";
import type { SupportMessageRow } from "@/app/(console)/support/page";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";

type Filter = "all" | "open" | "resolved";

export function SupportBrowser({
  initial,
  statusFilter,
}: {
  initial: SupportMessageRow[];
  statusFilter: Filter;
}) {
  const router = useRouter();
  const [rows, setRows] = useState(initial);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [navigating, startTransition] = useTransition();

  function setFilter(next: Filter) {
    startTransition(() => {
      if (next === "all") router.push("/support");
      else router.push(`/support?status=${next}`);
    });
  }

  async function resolve(id: string) {
    setPendingId(id);
    try {
      await bffJson(`support-messages/${id}/resolve`, { method: "POST" });
      setRows((prev) =>
        prev.map((row) =>
          row.id === id
            ? { ...row, status: "resolved", resolvedAt: new Date().toISOString() }
            : row,
        ),
      );
      toast.success("Marked resolved");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not resolve");
    } finally {
      setPendingId(null);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2">
        {(["all", "open", "resolved"] as const).map((value) => (
          <Button
            key={value}
            type="button"
            size="sm"
            variant={statusFilter === value ? "primary" : "secondary"}
            disabled={navigating}
            onClick={() => setFilter(value)}
          >
            {value === "all" ? "All" : value === "open" ? "Open" : "Resolved"}
          </Button>
        ))}
      </div>

      {rows.length === 0 ? (
        <div className="rounded-2xl border border-border bg-surface p-8 text-sm text-muted">
          No support messages in this filter.
        </div>
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface">
          {rows.map((row) => (
            <li key={row.id} className="flex flex-col gap-3 p-5 md:flex-row md:items-start md:justify-between">
              <div className="min-w-0 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={row.status === "open" ? "warning" : "neutral"}>
                    {row.status === "open" ? "Open" : "Resolved"}
                  </Badge>
                  <span className="text-xs uppercase tracking-wide text-muted">{row.reason}</span>
                  {row.createdAt ? (
                    <span className="text-xs text-muted">{formatDateTime(row.createdAt)}</span>
                  ) : null}
                </div>
                <p className="text-sm font-semibold text-ink">{row.name || "Anonymous"}</p>
                <p className="whitespace-pre-wrap text-sm text-ink">{row.message}</p>
                <p className="text-xs text-muted">
                  {[row.phone, row.telegramId ? `tg:${row.telegramId}` : null, row.userId ? `user:${row.userId}` : null]
                    .filter(Boolean)
                    .join(" · ") || "No contact metadata"}
                </p>
              </div>
              {row.status === "open" ? (
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  loading={pendingId === row.id}
                  onClick={() => void resolve(row.id)}
                >
                  <TickCircle size={16} color="currentColor" variant="Bold" />
                  Resolve
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
