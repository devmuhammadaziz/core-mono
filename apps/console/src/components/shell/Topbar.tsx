"use client";

import type { AdminUserDTO } from "@core/shared-types";
import { SearchNormal1 } from "iconsax-react";
import { AlertsBell } from "@/components/shell/AlertsBell";
import { Breadcrumbs } from "@/components/shell/Breadcrumbs";
import { HealthStatus } from "@/components/shell/HealthStatus";
import { MobileNav } from "@/components/shell/MobileNav";
import { ThemeToggle } from "@/components/shell/ThemeToggle";
import { UserMenu } from "@/components/shell/UserMenu";

export function Topbar({
  me,
  locked,
  onSearch,
}: {
  me: AdminUserDTO;
  locked: boolean;
  onSearch: () => void;
}) {
  return (
    <header className="sticky top-0 z-[40] flex h-16 items-center gap-3 border-b border-border bg-surface px-4 md:px-6">
      {locked ? null : <MobileNav />}
      <Breadcrumbs />
      <div className="ml-auto flex items-center gap-1">
        {locked ? null : (
          <button
            type="button"
            onClick={onSearch}
            className="mr-2 hidden h-10 items-center gap-2 rounded-[12px] border border-border px-3 text-sm text-muted hover:bg-canvas md:inline-flex"
          >
            <SearchNormal1 size={16} color="currentColor" />
            <span>Search</span>
            <span className="rounded-md bg-canvas px-1.5 py-0.5 text-xs">⌘K</span>
          </button>
        )}
        {locked ? null : <HealthStatus />}
        {locked ? null : <AlertsBell />}
        <ThemeToggle />
        <UserMenu me={me} locked={locked} />
      </div>
    </header>
  );
}
