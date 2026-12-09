"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { ColumnDef } from "@tanstack/react-table";
import type { AdminListingListItem, AdminListingPage, BotListingStatus } from "@core/shared-types";
import { BulkBar, type BulkAction } from "@/components/listings/BulkBar";
import { ListingSheet } from "@/components/listings/ListingSheet";
import { DataTable } from "@/components/console/DataTable";
import { StatusPill, type StatusTone } from "@/components/console/StatusPill";
import { Checkbox } from "@/components/ui/Checkbox";
import { messageOf } from "@/lib/api-error";
import { bffJson } from "@/lib/bff-client";
import { formatDateTime, formatTenge } from "@/lib/format";
import { LISTING_STATUS_LABEL, cityLabel, titleLabel } from "@/lib/labels";
import { readListingPage } from "@/lib/readers";

const TONE: Record<BotListingStatus, StatusTone> = {
  PENDING_REVIEW: "pending",
  PUBLISHING: "publishing",
  ACTIVE: "success",
  REJECTED: "danger",
  WITHDRAWN: "neutral",
  EXPIRED: "neutral",
};

const NEXT: Record<Exclude<BulkAction, "delete">, BotListingStatus> = {
  approve: "PUBLISHING",
  reject: "REJECTED",
  withdraw: "WITHDRAWN",
};

export function ListingsBrowser({
  initial,
  query,
  status,
  city,
  district,
}: {
  initial: AdminListingPage;
  query: string;
  status?: BotListingStatus;
  city?: string;
  district?: string;
}) {
  const router = useRouter();
  const [rows, setRows] = useState(initial.data);
  const [cursor, setCursor] = useState(initial.nextCursor);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [openId, setOpenId] = useState<string | null>(null);
  const selectedSet = useMemo(() => new Set(selected), [selected]);

  const columns = useMemo<ColumnDef<AdminListingListItem, unknown>[]>(() => [
    {
      id: "select",
      header: () => (
        <Checkbox
          checked={rows.length > 0 && rows.every((row) => selectedSet.has(row.id))}
          aria-label="Select all listings on this page"
          onCheckedChange={(checked) => setSelected(checked ? rows.map((row) => row.id) : [])}
        />
      ),
      cell: ({ row }) => (
        <Checkbox
          checked={selectedSet.has(row.original.id)}
          aria-label={`Select ${row.original.code}`}
          onCheckedChange={(checked) => {
            setSelected((current) => checked ? [...current, row.original.id] : current.filter((id) => id !== row.original.id));
          }}
        />
      ),
    },
    { id: "code", header: "Code", cell: ({ row }) => <span className="font-medium">{row.original.code}</span> },
    { id: "status", header: "Status", cell: ({ row }) => <StatusPill tone={TONE[row.original.status]}>{LISTING_STATUS_LABEL[row.original.status]}</StatusPill> },
    { id: "city", header: "City", cell: ({ row }) => cityLabel(row.original.city) },
    { id: "district", header: "District", cell: ({ row }) => titleLabel(row.original.district) },
    { id: "price", header: "Price", cell: ({ row }) => <span className="tabular-nums">{formatTenge(row.original.price)}</span> },
    { id: "created", header: "Created", cell: ({ row }) => formatDateTime(row.original.createdAt) },
  ], [rows, selectedSet]);

  async function loadMore() {
    if (!cursor || loading) return;
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ cursor, limit: "20" });
      if (query) params.set("q", query);
      if (status) params.set("status", status);
      if (city) params.set("city", city);
      if (district) params.set("district", district);
      const page = readListingPage(await bffJson<unknown>(`listings?${params.toString()}`));
      if (!page) throw new Error("Could not load more listings");
      setRows((current) => [...current, ...page.data]);
      setCursor(page.nextCursor);
    } catch (err) {
      setError(messageOf(err, "Could not load more listings"));
    } finally {
      setLoading(false);
    }
  }

  function onResult(action: BulkAction, result: { ok: string[] }) {
    const ok = new Set(result.ok);
    if (action === "delete") setRows((current) => current.filter((row) => !ok.has(row.id)));
    else setRows((current) => current.map((row) => ok.has(row.id) ? { ...row, status: NEXT[action] } : row));
    setSelected((current) => current.filter((id) => !ok.has(id)));
    router.refresh();
  }

  async function reload() {
    router.refresh();
    try {
      const params = new URLSearchParams({ limit: "20" });
      if (query) params.set("q", query);
      if (status) params.set("status", status);
      if (city) params.set("city", city);
      if (district) params.set("district", district);
      const page = readListingPage(await bffJson<unknown>(`listings?${params.toString()}`));
      if (!page) return;
      setRows(page.data);
      setCursor(page.nextCursor);
    } catch (err) {
      setError(messageOf(err, "Could not refresh listings"));
    }
  }

  return (
    <div className="flex flex-col gap-3">
      {error ? <p className="text-sm text-danger" role="alert">{error}</p> : null}
      <DataTable
        data={rows}
        columns={columns}
        getRowId={(row) => row.id}
        emptyTitle={query || status || city || district ? "No listings match these filters" : "No listings yet"}
        emptyDescription="Listings from the bot and the site show up here."
        hasMore={Boolean(cursor)}
        loadingMore={loading}
        onLoadMore={() => void loadMore()}
        onRowClick={(row) => setOpenId(row.id)}
      />
      {selected.length > 0 ? <BulkBar ids={selected} onClear={() => setSelected([])} onResult={onResult} /> : null}
      <ListingSheet
        id={openId}
        open={openId !== null}
        onOpenChange={(next) => { if (!next) setOpenId(null); }}
        onChanged={() => void reload()}
      />
    </div>
  );
}
