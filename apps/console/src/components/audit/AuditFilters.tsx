"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Input } from "@/components/ui/Input";

const FIELDS = [
  { key: "action", label: "Action", placeholder: "listing.approve" },
  { key: "actor", label: "Actor id", placeholder: "Admin id" },
  { key: "targetType", label: "Target type", placeholder: "listing" },
  { key: "from", label: "From", placeholder: "2026-12-01" },
  { key: "to", label: "To", placeholder: "2026-12-09" },
] as const;

export function AuditFilters({ initialQuery }: { initialQuery: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [query, setQuery] = useState(initialQuery);

  useEffect(() => setQuery(initialQuery), [initialQuery]);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      const current = params.get("q") ?? "";
      if (query.trim() === current) return;
      const next = new URLSearchParams(params.toString());
      if (query.trim()) next.set("q", query.trim());
      else next.delete("q");
      const qs = next.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname);
    }, 300);
    return () => window.clearTimeout(timeout);
  }, [pathname, params, query, router]);

  function commit(key: string, value: string) {
    const next = new URLSearchParams(params.toString());
    const trimmed = value.trim();
    if (trimmed) next.set(key, trimmed);
    else next.delete(key);
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname);
  }

  return (
    <div className="grid gap-3 md:grid-cols-3 xl:grid-cols-6">
      <Input label="Search" value={query} placeholder="Actor, action, or target" onChange={(event) => setQuery(event.target.value)} />
      {FIELDS.map((field) => (
        <Input
          key={field.key}
          label={field.label}
          placeholder={field.placeholder}
          defaultValue={params.get(field.key) ?? ""}
          onBlur={(event) => commit(field.key, event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") commit(field.key, event.currentTarget.value);
          }}
        />
      ))}
    </div>
  );
}
