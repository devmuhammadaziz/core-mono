"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { ColumnDef } from "@tanstack/react-table";
import type { SupportMessageRow } from "@/app/(console)/support/page";
import { DataTable } from "@/components/console/DataTable";
import { StatusPill } from "@/components/console/StatusPill";
import { SupportSheet } from "@/components/support/SupportSheet";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { formatDateTime } from "@/lib/format";

type Filter = "all" | "open" | "resolved";

function previewMessage(text: string): string {
  const compact = text.replace(/\s+/g, " ").trim();
  if (compact.length <= 72) return compact || "—";
  return `${compact.slice(0, 72)}…`;
}

export function SupportBrowser({
  initial,
  statusFilter,
}: {
  initial: SupportMessageRow[];
  statusFilter: Filter;
}) {
  const router = useRouter();
  const [rows, setRows] = useState(initial);
  const [openId, setOpenId] = useState<string | null>(null);
  const [navigating, startTransition] = useTransition();
  const openRow = rows.find((row) => row.id === openId) ?? null;

  function setFilter(next: Filter) {
    startTransition(() => {
      if (next === "all") router.push("/support");
      else router.push(`/support?status=${next}`);
    });
  }

  const columns = useMemo<ColumnDef<SupportMessageRow, unknown>[]>(
    () => [
      {
        id: "status",
        header: "Status",
        cell: ({ row }) => (
          <StatusPill tone={row.original.status === "open" ? "pending" : "neutral"}>
            {row.original.status === "open" ? "Open" : "Resolved"}
          </StatusPill>
        ),
      },
      {
        id: "source",
        header: "Source",
        cell: ({ row }) => (
          <Badge tone={row.original.source === "telegram" ? "primary" : "neutral"}>
            {row.original.source === "telegram" ? "Telegram" : "Website"}
          </Badge>
        ),
      },
      {
        id: "name",
        header: "Name",
        cell: ({ row }) => (
          <span className="font-medium text-ink">{row.original.name?.trim() || "Anonymous"}</span>
        ),
      },
      {
        id: "message",
        header: "Message",
        cell: ({ row }) => (
          <span className="block max-w-[320px] truncate text-muted" title={row.original.message}>
            {previewMessage(row.original.message)}
          </span>
        ),
      },
      {
        id: "reason",
        header: "Reason",
        cell: ({ row }) => (
          <span className="uppercase tracking-wide text-muted">{row.original.reason}</span>
        ),
      },
      {
        id: "received",
        header: "Received",
        cell: ({ row }) => (
          <span className="whitespace-nowrap tabular-nums text-muted">
            {formatDateTime(row.original.createdAt)}
          </span>
        ),
      },
    ],
    [],
  );

  return (
    <div className="flex flex-col gap-3">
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

      <DataTable
        data={rows}
        columns={columns}
        getRowId={(row) => row.id}
        emptyTitle="No support messages"
        emptyDescription={
          statusFilter === "all"
            ? "Website forms and Telegram Help messages show up here."
            : statusFilter === "open"
              ? "Nothing open in this filter."
              : "No resolved messages yet."
        }
        onRowClick={(row) => setOpenId(row.id)}
      />

      <SupportSheet
        message={openRow}
        open={openRow !== null}
        onOpenChange={(next) => {
          if (!next) setOpenId(null);
        }}
        onUpdated={(updated) =>
          setRows((current) => current.map((row) => (row.id === updated.id ? updated : row)))
        }
      />
    </div>
  );
}
