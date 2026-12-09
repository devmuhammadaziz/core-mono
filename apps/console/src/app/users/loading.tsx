import {
  StatsCardsSkeleton,
  UsersTableSkeleton,
} from "@/components/users/UsersTableSkeleton";

export default function UsersLoading() {
  return (
    <div className="flex flex-col gap-8">
      <header>
        <div className="h-4 w-24 animate-pulse rounded bg-[var(--border)]" />
        <div className="mt-2 h-9 w-48 animate-pulse rounded-lg bg-[var(--border)]" />
      </header>
      <StatsCardsSkeleton />
      <div className="h-11 w-full max-w-md animate-pulse rounded-xl bg-[var(--border)]" />
      <UsersTableSkeleton />
    </div>
  );
}