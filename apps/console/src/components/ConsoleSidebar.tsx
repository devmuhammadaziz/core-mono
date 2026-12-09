import Link from "next/link";
import { Profile2User } from "iconsax-react";
import { HealthBadge } from "@/components/HealthBadge";

const title = process.env.NEXT_PUBLIC_ADMIN_TITLE ?? "Jayla Console";

export function ConsoleSidebar() {
  return (
    <aside className="flex w-full flex-col border-b border-[var(--border)] bg-[var(--surface)] px-4 py-4 md:w-56 md:shrink-0 md:border-b-0 md:border-r md:px-5 md:py-6">
      <p className="text-lg font-bold tracking-tight text-[var(--ink)]">
        Jayla <span className="text-[var(--primary)]">Admin</span>
      </p>
      <p className="mt-1 text-xs font-semibold uppercase tracking-[0.12em] text-[var(--muted)]">
        {title}
      </p>
      <nav className="mt-6 flex flex-row gap-2 md:flex-col md:gap-1">
        <Link
          href="/users"
          className="inline-flex h-10 items-center gap-2 rounded-xl bg-[var(--primary-soft)] px-3 text-sm font-semibold text-[var(--primary)] transition-colors duration-200 hover:bg-[var(--primary-soft)]"
        >
          <Profile2User size={20} variant="Bold" color="currentColor" />
          Users
        </Link>
      </nav>
      <div className="mt-auto hidden pt-8 md:block">
        <HealthBadge />
      </div>
    </aside>
  );
}