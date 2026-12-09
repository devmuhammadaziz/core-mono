"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { NAV_ITEMS } from "@/lib/nav";

export function Breadcrumbs() {
  const pathname = usePathname();
  const current = NAV_ITEMS.find((item) => item.href === pathname || (item.href !== "/" && pathname.startsWith(`${item.href}/`)));
  const label = pathname === "/force-password-change" ? "Password" : (current?.label ?? "Dashboard");

  return (
    <nav aria-label="Breadcrumb" className="min-w-0 text-sm">
      <ol className="flex items-center gap-2 text-muted">
        <li>
          <Link href="/" className="hover:text-ink">
            Console
          </Link>
        </li>
        <li aria-hidden>/</li>
        <li className="truncate font-medium text-ink" aria-current="page">
          {label}
        </li>
      </ol>
    </nav>
  );
}
