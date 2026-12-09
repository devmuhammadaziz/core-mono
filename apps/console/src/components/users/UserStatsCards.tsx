import type { AdminUserStats } from "@core/shared-types";
import { Profile2User, Calendar, Call } from "iconsax-react";
import { formatStatCount } from "@/lib/format-user";

type StatItem = {
  label: string;
  value: number;
  icon: React.ReactNode;
};

export function UserStatsCards({ stats }: { stats: AdminUserStats }) {
  const items: StatItem[] = [
    {
      label: "Total users",
      value: stats.total,
      icon: <Profile2User size={24} variant="Bold" color="var(--primary)" />,
    },
    {
      label: "New today",
      value: stats.today,
      icon: <Calendar size={24} variant="Bold" color="var(--primary)" />,
    },
    {
      label: "With phone",
      value: stats.withPhone,
      icon: <Call size={24} variant="Bold" color="var(--primary)" />,
    },
  ];

  return (
    <div className="grid gap-4 sm:grid-cols-3">
      {items.map((item) => (
        <article
          key={item.label}
          className="rounded-2xl bg-[var(--surface)] p-5 shadow-[var(--shadow-float)]"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-[var(--muted)]">{item.label}</p>
              <p className="mt-2 text-3xl font-bold tabular-nums tracking-tight text-[var(--ink)]">
                {formatStatCount(item.value)}
              </p>
            </div>
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--primary-soft)]">
              {item.icon}
            </div>
          </div>
        </article>
      ))}
    </div>
  );
}