"use client";

import { useMemo, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import type { AdminUsersPage, TelegramUserDTO } from "@core/shared-types";
import { Copy, TickCircle } from "iconsax-react";
import { toast } from "sonner";
import { UserSheet, displayName } from "@/components/users/UserSheet";
import { useReveal } from "@/components/console/useReveal";
import { DataTable } from "@/components/console/DataTable";
import { StatusPill } from "@/components/console/StatusPill";
import { Badge } from "@/components/ui/Badge";
import { messageOf } from "@/lib/api-error";
import { bffJson } from "@/lib/bff-client";
import { formatDateTime } from "@/lib/format";
import { readUsersPage } from "@/lib/readers";

function PhoneCell({ user }: { user: TelegramUserDTO }) {
  const reveal = useReveal(user.phone ? `users/${user.id}/reveal-phone` : null);
  const shown = reveal.phone ?? user.phone;
  if (!shown) return "—";
  return (
    <span className="inline-flex items-center gap-1 tabular-nums">
      {shown}
      <button
        type="button"
        className="inline-flex size-8 items-center justify-center rounded-lg text-muted hover:bg-canvas hover:text-ink"
        aria-label="Copy phone number"
        onClick={() => {
          void navigator.clipboard.writeText(shown).then(() => toast.success("Phone copied")).catch(() => toast.error("Could not copy"));
        }}
      >
        {reveal.phone ? <TickCircle size={16} variant="Bold" color="currentColor" className="text-success" /> : <Copy size={16} color="currentColor" />}
      </button>
      {user.phone ? (
        <button type="button" className="text-xs font-semibold text-primary" disabled={reveal.loading} onClick={() => void reveal.reveal()}>
          {reveal.phone ? "10s" : "Reveal"}
        </button>
      ) : null}
    </span>
  );
}

export function UsersBrowser({ initial, query }: { initial: AdminUsersPage; query: string }) {
  const [users, setUsers] = useState(initial.data);
  const [cursor, setCursor] = useState(initial.nextCursor);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const openUser = users.find((user) => user.id === openId) ?? null;

  const columns = useMemo<ColumnDef<TelegramUserDTO, unknown>[]>(() => [
    { id: "name", header: "Name", cell: ({ row }) => displayName(row.original) },
    {
      id: "source",
      header: "Source",
      cell: ({ row }) => (
        <Badge tone="primary">
          {row.original.source === "google" ? "Google" : row.original.source === "telegram" ? "Telegram" : "Web"}
        </Badge>
      ),
    },
    {
      id: "username",
      header: "Username",
      cell: ({ row }) => row.original.username ? (
        <a className="font-medium text-primary" href={`https://t.me/${row.original.username}`} target="_blank" rel="noreferrer">@{row.original.username}</a>
      ) : row.original.email ? row.original.email : "—",
    },
    { id: "phone", header: "Phone", cell: ({ row }) => <PhoneCell user={row.original} /> },
    {
      id: "language",
      header: "Lang",
      cell: ({ row }) => (
        <Badge tone="primary">
          {row.original.language === "kk" ? "KK" : row.original.language === "en" ? "EN" : "RU"}
        </Badge>
      ),
    },
    {
      id: "status",
      header: "Status",
      cell: ({ row }) => <StatusPill tone={row.original.isBlocked ? "danger" : "success"}>{row.original.isBlocked ? "Blocked" : "Active"}</StatusPill>,
    },
    { id: "listings", header: "Listings", cell: ({ row }) => <span className="tabular-nums">{row.original.listingsCount}</span> },
    { id: "registered", header: "Registered", cell: ({ row }) => formatDateTime(row.original.registeredAt ?? row.original.createdAt) },
    { id: "seen", header: "Last seen", cell: ({ row }) => formatDateTime(row.original.lastSeenAt) },
  ], []);

  async function loadMore() {
    if (!cursor || loading) return;
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ cursor, limit: "20" });
      if (query) params.set("q", query);
      const page = readUsersPage(await bffJson<unknown>(`users?${params.toString()}`));
      if (!page) throw new Error("Could not load more users");
      setUsers((current) => [...current, ...page.data]);
      setCursor(page.nextCursor);
    } catch (err) {
      setError(messageOf(err, "Could not load more users"));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      {error ? <p className="text-sm text-danger" role="alert">{error}</p> : null}
      <DataTable
        data={users}
        columns={columns}
        getRowId={(user) => user.id}
        emptyTitle={query ? "No users match your search" : "No users yet"}
        emptyDescription={query ? "Try a different name, email, username, or Telegram ID." : "Users appear after Google, Telegram, or web sign-in."}
        hasMore={Boolean(cursor)}
        loadingMore={loading}
        onLoadMore={() => void loadMore()}
        onRowClick={(user) => setOpenId(user.id)}
      />
      <UserSheet
        user={openUser}
        open={openUser !== null}
        onOpenChange={(next) => { if (!next) setOpenId(null); }}
        onUpdated={(updated) => setUsers((current) => current.map((user) => user.id === updated.id ? updated : user))}
      />
    </div>
  );
}
