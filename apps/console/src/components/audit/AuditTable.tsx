"use client";

import { useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import type { AuditLogDTO, AuditLogPage } from "@core/shared-types";
import { DataTable } from "@/components/console/DataTable";
import { messageOf } from "@/lib/api-error";
import { bffJson } from "@/lib/bff-client";
import { formatDateTime } from "@/lib/format";
import { readAuditPage } from "@/lib/readers";

const columns: ColumnDef<AuditLogDTO, unknown>[] = [
  { id: "at", header: "When", cell: ({ row }) => formatDateTime(row.original.at) },
  { id: "actor", header: "Actor", cell: ({ row }) => row.original.actorName },
  { id: "action", header: "Action", cell: ({ row }) => <span className="font-medium">{row.original.action}</span> },
  { id: "target", header: "Target", cell: ({ row }) => row.original.targetType ?? "—" },
  { id: "id", header: "Target id", cell: ({ row }) => <span className="inline-block max-w-[180px] truncate" title={row.original.targetId}>{row.original.targetId ?? "—"}</span> },
];

export function AuditTable({ initial, filter }: { initial: AuditLogPage; filter: string }) {
  const [rows, setRows] = useState(initial.data);
  const [cursor, setCursor] = useState(initial.nextCursor);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function loadMore() {
    if (!cursor || loading) return;
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams(filter);
      params.set("cursor", cursor);
      params.set("limit", "20");
      const page = readAuditPage(await bffJson<unknown>(`audit?${params.toString()}`));
      if (!page) throw new Error("Audit page was not usable");
      setRows((current) => [...current, ...page.data]);
      setCursor(page.nextCursor);
    } catch (err) {
      setError(messageOf(err, "Could not load more events"));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      {error ? <p className="text-sm text-danger" role="alert">{error}</p> : null}
      <DataTable
        data={rows}
        columns={columns}
        getRowId={(row) => row.id}
        emptyTitle="No audit events"
        emptyDescription="Actions from the console show up here."
        hasMore={Boolean(cursor)}
        loadingMore={loading}
        onLoadMore={() => void loadMore()}
        onRowClick={(row) => setExpanded((current) => (current === row.id ? null : row.id))}
        expandedId={expanded}
        renderExpanded={(row) => (
          <div className="flex flex-col gap-2 text-sm">
            <p className="text-muted">IP {row.ip ?? "—"} · {row.userAgent ?? "No user agent"}</p>
            <pre className="overflow-auto rounded-[12px] bg-surface p-3 text-xs text-ink">{JSON.stringify(row.meta ?? {}, null, 2)}</pre>
          </div>
        )}
      />
    </div>
  );
}
