function SkeletonRow() {
  return (
    <div className="flex gap-4 px-4 py-3.5">
      <div className="h-4 w-32 animate-pulse rounded bg-[var(--canvas)]" />
      <div className="h-4 w-24 animate-pulse rounded bg-[var(--canvas)]" />
      <div className="h-4 w-28 animate-pulse rounded bg-[var(--canvas)]" />
      <div className="h-4 w-10 animate-pulse rounded-full bg-[var(--canvas)]" />
      <div className="h-4 w-8 animate-pulse rounded bg-[var(--canvas)]" />
      <div className="h-4 w-36 animate-pulse rounded bg-[var(--canvas)]" />
      <div className="h-4 w-36 animate-pulse rounded bg-[var(--canvas)]" />
    </div>
  );
}

export function StatsCardsSkeleton() {
  return (
    <div className="grid gap-4 sm:grid-cols-3">
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className="h-[108px] animate-pulse rounded-2xl bg-[var(--surface)] shadow-[var(--shadow-float)]"
        />
      ))}
    </div>
  );
}

export function UsersTableSkeleton({ rows = 8 }: { rows?: number }) {
  return (
    <div className="overflow-hidden rounded-2xl bg-[var(--surface)] shadow-[var(--shadow-float)]">
      <div className="border-b border-[var(--border)] px-4 py-3">
        <div className="h-3 w-48 animate-pulse rounded bg-[var(--canvas)]" />
      </div>
      <div className="divide-y divide-[var(--border)]/80">
        {Array.from({ length: rows }, (_, i) => (
          <SkeletonRow key={i} />
        ))}
      </div>
    </div>
  );
}