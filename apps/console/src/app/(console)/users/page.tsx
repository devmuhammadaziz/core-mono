import type { Metadata } from "next";
import { Suspense } from "react";
import type { AdminUsersPage, AdminUserStats } from "@core/shared-types";
import { ConsoleRequestError, rethrowIfRedirect } from "@/lib/api-error";
import { adminJson } from "@/lib/admin-fetch";
import { formatNumber } from "@/lib/format";
import { ExportLink } from "@/components/console/ExportLink";
import { KpiCard } from "@/components/console/KpiCard";
import { LoadError } from "@/components/console/LoadError";
import { PageHeader } from "@/components/console/PageHeader";
import { QuerySearch } from "@/components/console/QuerySearch";
import { Skeleton } from "@/components/ui/Skeleton";
import { UsersBrowser } from "@/components/users/UsersBrowser";

export const metadata: Metadata = { title: "Users" };

type PageProps = { searchParams: Promise<{ q?: string }> };

function readUsers(value: unknown): AdminUsersPage | null {
  if (!value || typeof value !== "object" || !("data" in value)) return null;
  const data = value.data;
  if (!Array.isArray(data)) return null;
  const nextCursor = "nextCursor" in value && typeof value.nextCursor === "string" ? value.nextCursor : undefined;
  return { data: data as AdminUsersPage["data"], nextCursor };
}

function readStats(value: unknown): AdminUserStats | null {
  if (!value || typeof value !== "object" || !("data" in value)) return null;
  const data = value.data;
  if (!data || typeof data !== "object") return null;
  const stats = data as AdminUserStats;
  if (typeof stats.total !== "number" || typeof stats.today !== "number" || typeof stats.withPhone !== "number") return null;
  return stats;
}

export default async function UsersPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const query = params.q?.trim() ?? "";
  const usersPath = query ? `users?q=${encodeURIComponent(query)}&limit=20` : "users?limit=20";

  let stats: AdminUserStats | null = null;
  let statsError: string | null = null;
  let users: AdminUsersPage | null = null;
  let usersError: string | null = null;

  try {
    const [statsResult, usersResult] = await Promise.allSettled([
      adminJson<unknown>("users/stats"),
      adminJson<unknown>(usersPath),
    ]);
    if (statsResult.status === "fulfilled") {
      stats = readStats(statsResult.value);
      if (!stats) statsError = "User stats were not usable.";
    } else {
      rethrowIfRedirect(statsResult.reason);
      statsError = statsResult.reason instanceof ConsoleRequestError ? statsResult.reason.message : "Could not load user stats.";
    }
    if (usersResult.status === "fulfilled") {
      users = readUsers(usersResult.value);
      if (!users) usersError = "The user list was not usable.";
    } else {
      rethrowIfRedirect(usersResult.reason);
      usersError = usersResult.reason instanceof ConsoleRequestError ? usersResult.reason.message : "Could not load users.";
    }
  } catch (error) {
    rethrowIfRedirect(error);
    return <LoadError message={error instanceof Error ? error.message : "Could not load users."} />;
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Users"
        description="Telegram accounts that have used Jayla."
        actions={<ExportLink href={query ? `/api/bff/users/export.csv?q=${encodeURIComponent(query)}` : "/api/bff/users/export.csv"} />}
      />
      {statsError ? <LoadError message={statsError} /> : null}
      {stats ? (
        <div className="grid gap-4 md:grid-cols-3">
          <KpiCard label="Total users" value={formatNumber(stats.total)} />
          <KpiCard label="New today" value={formatNumber(stats.today)} />
          <KpiCard label="With phone" value={formatNumber(stats.withPhone)} />
        </div>
      ) : null}
      <Suspense fallback={<Skeleton className="h-12 max-w-md" />}>
        <QuerySearch initial={query} label="Search users" placeholder="Name, @username, phone, Telegram ID" />
      </Suspense>
      {usersError ? <LoadError message={usersError} /> : null}
      {users ? <UsersBrowser key={`${query}:${users.data[0]?.id ?? "empty"}`} initial={users} query={query} /> : null}
    </div>
  );
}
