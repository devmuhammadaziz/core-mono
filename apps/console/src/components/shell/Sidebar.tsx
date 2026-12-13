"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { SidebarLeft } from "iconsax-react";
import { cn } from "@/lib/cn";
import { isNavActive, NAV_GROUPS } from "@/lib/nav";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/Tooltip";

const STORAGE_KEY = "console-sidebar-collapsed";

export function Sidebar() {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setCollapsed(window.localStorage.getItem(STORAGE_KEY) === "1");
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    window.localStorage.setItem(STORAGE_KEY, collapsed ? "1" : "0");
  }, [collapsed, ready]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key === "\\") {
        event.preventDefault();
        setCollapsed((value) => !value);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <aside
      className={cn(
        "hidden shrink-0 flex-col border-r border-border bg-surface md:flex",
        collapsed ? "w-[72px]" : "w-[248px]",
      )}
    >
      <Link
        href="/"
        className="flex h-16 shrink-0 items-center overflow-visible px-4 py-3"
        aria-label="Jayla console home"
      >
        {collapsed ? (
          <BrandLogo markOnly />
        ) : (
          <BrandLogo variant="dark" className="h-9" />
        )}
      </Link>
      <nav className="flex flex-1 flex-col gap-4 overflow-y-auto px-3 pb-3">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            {collapsed ? null : <p className="menu-label px-2">{group.label}</p>}
            <div className="flex flex-col gap-1">
              {group.items.map((item) => {
                const active = isNavActive(pathname, item.href);
                const Icon = item.icon;
                const link = (
                  <Link
                    href={item.href}
                    aria-label={item.label}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex h-10 items-center gap-3 rounded-[10px] px-3 text-sm font-medium",
                      active ? "bg-primary-soft text-primary" : "text-muted hover:bg-canvas hover:text-ink",
                      collapsed && "justify-center px-0",
                    )}
                  >
                    <Icon size={20} variant={active ? "Bold" : "Linear"} color="currentColor" />
                    {collapsed ? null : <span className="whitespace-nowrap">{item.label}</span>}
                  </Link>
                );
                return collapsed ? (
                  <Tooltip key={item.href}>
                    <TooltipTrigger asChild>{link}</TooltipTrigger>
                    <TooltipContent side="right">{item.label}</TooltipContent>
                  </Tooltip>
                ) : (
                  <div key={item.href}>{link}</div>
                );
              })}
            </div>
          </div>
        ))}
      </nav>
      <div className="border-t border-border p-3">
        <button
          type="button"
          className="flex h-10 w-full items-center justify-center gap-2 rounded-[10px] text-sm font-medium text-muted hover:bg-canvas hover:text-ink"
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          onClick={() => setCollapsed((value) => !value)}
        >
          <SidebarLeft size={20} color="currentColor" />
          {collapsed ? null : <span>Collapse</span>}
        </button>
      </div>
    </aside>
  );
}
