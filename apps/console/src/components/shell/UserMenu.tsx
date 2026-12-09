"use client";

import type { AdminUserDTO } from "@core/shared-types";
import Link from "next/link";
import { Logout, Setting2 } from "iconsax-react";
import { signOut } from "@/lib/bff-client";
import { Avatar } from "@/components/ui/Avatar";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/DropdownMenu";

function initials(username: string): string {
  return username.slice(0, 2).toUpperCase();
}

export function UserMenu({ me, locked = false }: { me: AdminUserDTO; locked?: boolean }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="inline-flex h-10 items-center gap-2 rounded-[12px] px-1.5 hover:bg-canvas" aria-label="Account menu">
        <Avatar fallback={initials(me.username)} />
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuLabel className="normal-case tracking-normal">
          <span className="block text-sm font-semibold text-ink">{me.username}</span>
          <span className="block text-xs font-medium text-muted">{me.role}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {locked ? null : (
          <DropdownMenuItem asChild>
            <Link href="/settings">
              <Setting2 size={20} color="currentColor" />
              Settings
            </Link>
          </DropdownMenuItem>
        )}
        <DropdownMenuItem onSelect={() => void signOut()}>
          <Logout size={20} color="currentColor" />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
