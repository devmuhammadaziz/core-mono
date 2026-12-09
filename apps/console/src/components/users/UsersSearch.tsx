"use client";

import { useEffect, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { SearchNormal1 } from "iconsax-react";

const DEBOUNCE_MS = 300;

export function UsersSearch({ initialQuery }: { initialQuery: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [, startTransition] = useTransition();
  const [value, setValue] = useState(initialQuery);

  useEffect(() => {
    setValue(initialQuery);
  }, [initialQuery]);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      const trimmed = value.trim();
      const current = searchParams.get("q")?.trim() ?? "";
      if (trimmed === current) {
        return;
      }
      const params = new URLSearchParams(searchParams.toString());
      if (trimmed) {
        params.set("q", trimmed);
      } else {
        params.delete("q");
      }
      const qs = params.toString();
      startTransition(() => {
        router.replace(qs ? `${pathname}?${qs}` : pathname);
      });
    }, DEBOUNCE_MS);

    return () => window.clearTimeout(timeout);
  }, [value, pathname, router, searchParams]);

  return (
    <label className="relative block w-full max-w-md">
      <span className="sr-only">Search users</span>
      <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--muted)]">
        <SearchNormal1 size={20} color="currentColor" />
      </span>
      <input
        type="search"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder="Name, @username, phone, Telegram ID…"
        className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] py-0 pl-11 pr-4 text-[15px] text-[var(--ink)] placeholder:text-[var(--muted)] transition-shadow duration-200 focus-visible:border-[var(--primary)]"
        autoComplete="off"
        spellCheck={false}
      />
    </label>
  );
}