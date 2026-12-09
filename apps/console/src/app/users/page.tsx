import { Suspense } from "react";
import { Profile2User } from "iconsax-react";
import { UserStatsCards } from "@/components/users/UserStatsCards";
import { UsersSearch } from "@/components/users/UsersSearch";
import { UsersTableSection } from "@/components/users/UsersTableSection";
import { UsersTableSkeleton } from "@/components/users/UsersTableSkeleton";
import { HealthBadge } from "@/components/HealthBadge";
import { fetchAdminUsers, fetchAdminUserStats } from "@/lib/admin-api";

type PageProps = {
  searchParams: Promise<{ q?: string }>;
};

export default async function UsersPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const query = params.q?.trim() ?? "";

  const [statsResult, usersResult] = await Promise.allSettled([
    fetchAdminUserStats(),
    fetchAdminUsers({ q: query || undefined, limit: 20 }),
  ]);

  const stats =
    statsResult.status === "fulfilled" ? statsResult.value : null;
  const statsError =
    statsResult.status === "rejected"
      ? statsResult.reason instanceof Error
        ? statsResult.reason.message
        : "Failed to load stats"
      : null;

  const usersPage =
    usersResult.status === "fulfilled" ? usersResult.value : null;
  const usersError =
    usersResult.status === "rejected"
      ? usersResult.reason instanceof Error
        ? usersResult.reason.message
        : "Failed to load users"
      : null;

  const tableKey = `${query}|${usersPage?.data[0]?.id ?? "empty"}|${usersPage?.nextCursor ?? ""}`;

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-[var(--muted)]">Directory</p>
          <h1 className="mt-1 flex items-center gap-2 text-2xl font-bold tracking-tight text-[var(--ink)] md:text-3xl">
            <Profile2User size={28} variant="Bold" color="var(--primary)" />
            Users
          </h1>
        </div>
        <div className="md:hidden">
          <HealthBadge />
        </div>
      </header>

      {statsError ? (
        <div
          className="rounded-2xl border border-[var(--danger)]/30 bg-[color-mix(in_srgb,var(--danger)_8%,white)] px-4 py-3 text-sm text-[var(--danger)]"
          role="alert"
        >
          Stats: {statsError}
        </div>
      ) : null}

      {stats ? <UserStatsCards stats={stats} /> : null}

      <Suspense fallback={<div className="h-11 w-full max-w-md animate-pulse rounded-xl bg-[var(--border)]" />}>
        <UsersSearch initialQuery={query} />
      </Suspense>

      {usersError ? (
        <div
          className="rounded-2xl border border-[var(--danger)]/30 bg-[color-mix(in_srgb,var(--danger)_8%,white)] px-4 py-3 text-sm text-[var(--danger)]"
          role="alert"
        >
          {usersError}
        </div>
      ) : null}

      {usersPage ? (
        <section className="overflow-hidden rounded-2xl bg-[var(--surface)] shadow-[var(--shadow-float)]">
          <UsersTableSection
            key={tableKey}
            initialUsers={usersPage.data}
            initialNextCursor={usersPage.nextCursor}
            query={query}
          />
        </section>
      ) : !usersError ? (
        <UsersTableSkeleton />
      ) : null}
    </div>
  );
}