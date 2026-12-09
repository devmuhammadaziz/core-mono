"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import type { BroadcastDTO, BroadcastPage, BroadcastStatus } from "@core/shared-types";
import { Add } from "iconsax-react";
import { BroadcastSheet } from "@/components/broadcasts/BroadcastSheet";
import { DataTable } from "@/components/console/DataTable";
import { StatusPill, type StatusTone } from "@/components/console/StatusPill";
import { Button } from "@/components/ui/Button";
import { Progress } from "@/components/ui/Progress";
import { messageOf } from "@/lib/api-error";
import { bffJson } from "@/lib/bff-client";
import { formatDateTime } from "@/lib/format";
import { AUDIENCE_LABEL, BROADCAST_STATUS_LABEL } from "@/lib/labels";
import { readBroadcastPage } from "@/lib/readers";

const TONE: Record<BroadcastStatus, StatusTone> = {
  draft: "neutral",
  scheduled: "pending",
  sending: "publishing",
  sent: "success",
  failed: "danger",
  cancelled: "neutral",
};

export function BroadcastsBoard({ initial }: { initial: BroadcastPage }) {
  const queryClient = useQueryClient();
  const [extra, setExtra] = useState<BroadcastDTO[]>([]);
  const [cursor, setCursor] = useState(initial.nextCursor);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState<string | null>(null);
  const [editing, setEditing] = useState<BroadcastDTO | null | undefined>(undefined);
  const query = useQuery({
    queryKey: ["broadcasts"],
    queryFn: async () => {
      const page = readBroadcastPage(await bffJson<unknown>("broadcasts?limit=20"));
      if (!page) throw new Error("Broadcasts were not usable");
      return page;
    },
    initialData: initial,
    refetchInterval: (current) => (current.state.data?.data.some((row) => row.status === "sending") ? 15_000 : false),
  });

  const rows = [...(query.data?.data ?? []), ...extra];
  const columns: ColumnDef<BroadcastDTO, unknown>[] = [
    { id: "title", header: "Title", cell: ({ row }) => <span className="font-medium">{row.original.title}</span> },
    { id: "audience", header: "Audience", cell: ({ row }) => AUDIENCE_LABEL[row.original.audience] },
    { id: "status", header: "Status", cell: ({ row }) => <StatusPill tone={TONE[row.original.status]}>{BROADCAST_STATUS_LABEL[row.original.status]}</StatusPill> },
    {
      id: "progress",
      header: "Progress",
      cell: ({ row }) => {
        const targeted = row.original.targeted;
        const value = targeted > 0 ? Math.round((row.original.sent / targeted) * 100) : 0;
        return (
          <span className="flex min-w-36 items-center gap-2">
            <Progress value={value} className="w-24" />
            <span className="tabular-nums text-muted">{row.original.sent}/{targeted}</span>
          </span>
        );
      },
    },
    { id: "updated", header: "Updated", cell: ({ row }) => formatDateTime(row.original.updatedAt) },
  ];

  async function loadMore() {
    const next = cursor ?? query.data?.nextCursor;
    if (!next || loadingMore) return;
    setLoadingMore(true);
    setMoreError(null);
    try {
      const page = readBroadcastPage(await bffJson<unknown>(`broadcasts?cursor=${encodeURIComponent(next)}&limit=20`));
      if (!page) throw new Error("Could not load more broadcasts");
      setExtra((current) => [...current, ...page.data]);
      setCursor(page.nextCursor);
    } catch (error) {
      setMoreError(messageOf(error, "Could not load more broadcasts"));
    } finally {
      setLoadingMore(false);
    }
  }

  function refresh() {
    setExtra([]);
    setCursor(undefined);
    void queryClient.invalidateQueries({ queryKey: ["broadcasts"] });
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex justify-end">
        <Button size="sm" onClick={() => setEditing(null)}>
          <Add size={16} color="currentColor" />
          New broadcast
        </Button>
      </div>
      {query.isError ? <p className="text-sm text-danger">{messageOf(query.error, "Could not refresh broadcasts")}</p> : null}
      {moreError ? <p className="text-sm text-danger">{moreError}</p> : null}
      <DataTable
        data={rows}
        columns={columns}
        getRowId={(row) => row.id}
        emptyTitle="No broadcasts yet"
        emptyDescription="Create a draft, check the audience count, then send it."
        onRowClick={(row) => setEditing(row)}
        hasMore={Boolean(cursor ?? query.data?.nextCursor)}
        loadingMore={loadingMore}
        onLoadMore={() => void loadMore()}
      />
      {editing !== undefined ? (
        <BroadcastSheet key={editing?.id ?? "new"} initial={editing} open onOpenChange={(next) => { if (!next) setEditing(undefined); }} onSaved={refresh} />
      ) : null}
    </div>
  );
}
