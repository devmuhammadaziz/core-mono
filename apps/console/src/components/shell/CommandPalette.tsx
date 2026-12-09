"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Command } from "cmdk";
import type { AdminSearchResult } from "@core/shared-types";
import { useTheme } from "next-themes";
import { bffJson, signOut } from "@/lib/bff-client";
import { NAV_ITEMS } from "@/lib/nav";
import { Dialog, DialogContent } from "@/components/ui/Dialog";

function destination(result: AdminSearchResult): string {
  if (result.kind === "user") return `/users?q=${encodeURIComponent(result.label)}`;
  if (result.kind === "listing") {
    const code = result.label.split("·")[0]?.trim() ?? "";
    return code ? `/listings?q=${encodeURIComponent(code)}` : "/listings";
  }
  if (result.kind === "incident") return "/health";
  if (result.kind === "broadcast") return "/broadcasts";
  if (result.kind === "admin") return "/settings";
  return result.href.startsWith("/") && !result.href.startsWith("//") ? result.href : "/";
}

export function CommandPalette({
  open,
  onOpenChange,
  onShortcuts,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onShortcuts: () => void;
}) {
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();
  const [query, setQuery] = useState("");
  const term = query.trim();

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        onOpenChange(!open);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onOpenChange, open]);

  const search = useQuery({
    queryKey: ["admin-search", term],
    enabled: open && term.length > 0,
    queryFn: () => bffJson<{ data: AdminSearchResult[] }>(`search?q=${encodeURIComponent(term)}`),
  });

  function go(href: string) {
    onOpenChange(false);
    setQuery("");
    router.push(href);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title="Search" titleClassName="sr-only" showClose={false} className="overflow-hidden p-0">
        <Command label="Command menu" shouldFilter={term.length === 0} className="bg-surface text-ink">
          <Command.Input
            value={query}
            onValueChange={setQuery}
            placeholder="Search or jump to…"
            className="h-12 w-full border-b border-border bg-transparent px-4 text-[15px] outline-none placeholder:text-muted"
          />
          <Command.List className="max-h-[360px] overflow-y-auto p-2">
            <Command.Empty className="px-3 py-6 text-center text-sm text-muted">
              {search.isFetching ? "Searching…" : "No matches."}
            </Command.Empty>
            {term.length === 0 ? (
              <>
                <Command.Group heading="Navigate" className="text-xs font-semibold uppercase tracking-wide text-muted">
                  {NAV_ITEMS.map((item) => (
                    <Command.Item key={item.href} value={item.label} onSelect={() => go(item.href)} className="menu-item cursor-pointer aria-selected:bg-canvas">
                      {item.label}
                    </Command.Item>
                  ))}
                </Command.Group>
                <Command.Group heading="Actions" className="text-xs font-semibold uppercase tracking-wide text-muted">
                  <Command.Item onSelect={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")} className="menu-item cursor-pointer aria-selected:bg-canvas">
                    Toggle theme
                  </Command.Item>
                  <Command.Item
                    onSelect={() => {
                      onOpenChange(false);
                      onShortcuts();
                    }}
                    className="menu-item cursor-pointer aria-selected:bg-canvas"
                  >
                    Keyboard shortcuts
                  </Command.Item>
                  <Command.Item onSelect={() => void signOut()} className="menu-item cursor-pointer aria-selected:bg-canvas">
                    Sign out
                  </Command.Item>
                </Command.Group>
              </>
            ) : (
              <Command.Group heading="Records" className="text-xs font-semibold uppercase tracking-wide text-muted">
                {(search.data?.data ?? []).map((result) => (
                  <Command.Item
                    key={`${result.kind}-${result.id}`}
                    value={`${result.kind} ${result.label} ${result.description ?? ""}`}
                    onSelect={() => go(destination(result))}
                    className="menu-item h-auto cursor-pointer whitespace-normal py-2 aria-selected:bg-canvas"
                  >
                    <span className="flex min-w-0 flex-col">
                      <span className="truncate">{result.label}</span>
                      <span className="text-xs text-muted">{result.description ?? result.kind}</span>
                    </span>
                  </Command.Item>
                ))}
              </Command.Group>
            )}
          </Command.List>
        </Command>
      </DialogContent>
    </Dialog>
  );
}
