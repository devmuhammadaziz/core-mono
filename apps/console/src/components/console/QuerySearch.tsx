"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { SearchNormal1 } from "iconsax-react";

export function QuerySearch({ initial, placeholder, label }: { initial: string; placeholder: string; label: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [value, setValue] = useState(initial);

  useEffect(() => setValue(initial), [initial]);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      const trimmed = value.trim();
      const current = params.get("q")?.trim() ?? "";
      if (trimmed === current) return;
      const next = new URLSearchParams(params.toString());
      if (trimmed) next.set("q", trimmed);
      else next.delete("q");
      const qs = next.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname);
    }, 300);
    return () => window.clearTimeout(timeout);
  }, [value, pathname, router, params]);

  return (
    <label className="relative block w-full max-w-md">
      <span className="sr-only">{label}</span>
      <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted">
        <SearchNormal1 size={20} color="currentColor" />
      </span>
      <input
        value={value}
        onChange={(event) => setValue(event.target.value)}
        placeholder={placeholder}
        className="field-focus h-12 w-full rounded-[12px] border border-border bg-surface pl-11 pr-4 text-[15px] text-ink outline-none placeholder:text-muted"
        autoComplete="off"
        spellCheck={false}
      />
    </label>
  );
}
