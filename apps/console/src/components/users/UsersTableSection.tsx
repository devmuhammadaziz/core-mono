"use client";

import { useState, useTransition } from "react";
import type { TelegramUserDTO } from "@core/shared-types";
import { SearchNormal1 } from "iconsax-react";
import { loadMoreAdminUsers } from "@/app/users/actions";
import { CopyPhoneButton } from "@/components/users/CopyPhoneButton";
import { formatDateTime, formatUserDisplayName } from "@/lib/format-user";

function LanguageBadge({ language }: { language: TelegramUserDTO["language"] }) {
  const label = language === "kk" ? "KK" : "RU";
  return (
    <span className="inline-flex rounded-full bg-[var(--primary-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--primary)]">
      {label}
    </span>
  );
}

function UserRow({ user }: { user: TelegramUserDTO }) {
  const name = formatUserDisplayName(user);

  return (
    <tr className="border-b border-[var(--border)]/80 last:border-b-0">
      <td className="px-4 py-3.5 text-sm font-medium text-[var(--ink)]">{name}</td>
      <td className="px-4 py-3.5 text-sm">
        {user.username ? (
          <a
            href={`https://t.me/${user.username}`}
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-[var(--primary)] hover:underline"
          >
            @{user.username}
          </a>
        ) : (
          <span className="text-[var(--muted)]">—</span>
        )}
      </td>
      <td className="px-4 py-3.5">
        {user.phone ? (
          <div className="flex items-center gap-1">
            <span className="text-sm tabular-nums text-[var(--ink)]">{user.phone}</span>
            <CopyPhoneButton phone={user.phone} />
          </div>
        ) : (
          <span className="text-sm text-[var(--muted)]">—</span>
        )}
      </td>
      <td className="px-4 py-3.5">
        <LanguageBadge language={user.language} />
      </td>
      <td className="px-4 py-3.5 text-sm tabular-nums text-[var(--ink)]">
        {user.listingsCount}
      </td>
      <td className="whitespace-nowrap px-4 py-3.5 text-sm text-[var(--muted)]">
        {formatDateTime(user.registeredAt ?? user.createdAt)}
      </td>
      <td className="whitespace-nowrap px-4 py-3.5 text-sm text-[var(--muted)]">
        {formatDateTime(user.lastSeenAt)}
      </td>
    </tr>
  );
}

function EmptyState({ hasQuery }: { hasQuery: boolean }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--primary-soft)]">
        <SearchNormal1 size={28} variant="Bold" color="var(--primary)" />
      </div>
      <p className="mt-4 text-lg font-semibold text-[var(--ink)]">
        {hasQuery ? "No users match your search" : "No users yet"}
      </p>
      <p className="mt-2 max-w-sm text-sm text-[var(--muted)]">
        {hasQuery
          ? "Try a different name, username, phone, or Telegram ID."
          : "Telegram users will appear here after they start the bot."}
      </p>
    </div>
  );
}

export type UsersTableSectionProps = {
  initialUsers: TelegramUserDTO[];
  initialNextCursor?: string;
  query: string;
};

export function UsersTableSection({
  initialUsers,
  initialNextCursor,
  query,
}: UsersTableSectionProps) {
  const [users, setUsers] = useState(initialUsers);
  const [nextCursor, setNextCursor] = useState(initialNextCursor);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const hasQuery = query.trim().length > 0;

  if (users.length === 0) {
    return <EmptyState hasQuery={hasQuery} />;
  }

  function handleLoadMore() {
    if (!nextCursor || isPending) {
      return;
    }
    const cursor = nextCursor;
    startTransition(async () => {
      setError(null);
      try {
        const page = await loadMoreAdminUsers(query || undefined, cursor);
        setUsers((prev) => [...prev, ...page.data]);
        setNextCursor(page.nextCursor);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load more");
      }
    });
  }

  return (
    <div>
      <div className="scrollbar-thin overflow-x-auto">
        <table className="w-full min-w-[880px] border-collapse text-left">
          <thead>
            <tr className="border-b border-[var(--border)] text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">
              <th className="px-4 py-3 font-semibold">Name</th>
              <th className="px-4 py-3 font-semibold">Username</th>
              <th className="px-4 py-3 font-semibold">Phone</th>
              <th className="px-4 py-3 font-semibold">Lang</th>
              <th className="px-4 py-3 font-semibold">Listings</th>
              <th className="px-4 py-3 font-semibold">Registered</th>
              <th className="px-4 py-3 font-semibold">Last seen</th>
            </tr>
          </thead>
          <tbody>
            {users.map((user) => (
              <UserRow key={user.id} user={user} />
            ))}
          </tbody>
        </table>
      </div>
      {error ? (
        <p className="mt-4 text-sm text-[var(--danger)]" role="alert">
          {error}
        </p>
      ) : null}
      {nextCursor ? (
        <div className="mt-6 flex justify-center">
          <button
            type="button"
            disabled={isPending}
            onClick={handleLoadMore}
            className="inline-flex h-11 min-w-[140px] items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] px-5 text-sm font-semibold text-[var(--ink)] transition-colors duration-200 hover:bg-[var(--canvas)] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isPending ? "Loading…" : "Load more"}
          </button>
        </div>
      ) : null}
    </div>
  );
}