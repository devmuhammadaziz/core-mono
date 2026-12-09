"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Drawer } from "vaul";
import { Home2, Menu } from "iconsax-react";
import { cn } from "@/lib/cn";
import { isNavActive, NAV_GROUPS } from "@/lib/nav";

export function MobileNav() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  return (
    <Drawer.Root open={open} onOpenChange={setOpen} direction="left">
      <Drawer.Trigger className="inline-flex size-10 items-center justify-center rounded-[12px] text-ink hover:bg-canvas md:hidden" aria-label="Open navigation">
        <Menu size={20} color="currentColor" />
      </Drawer.Trigger>
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-[70] bg-ink/40" />
        <Drawer.Content className="fixed inset-y-0 left-0 z-[70] flex w-[min(100%,280px)] flex-col bg-surface outline-none" aria-describedby={undefined}>
          <div className="flex h-16 items-center gap-2 px-4">
            <Home2 size={24} variant="Bold" color="currentColor" className="text-primary" />
            <Drawer.Title className="text-lg font-extrabold text-ink">Jayla</Drawer.Title>
          </div>
          <Drawer.Description className="sr-only">Console navigation</Drawer.Description>
          <nav className="flex flex-1 flex-col gap-4 overflow-y-auto px-3 pb-6">
            {NAV_GROUPS.map((group) => (
              <div key={group.label}>
                <p className="menu-label">{group.label}</p>
                {group.items.map((item) => {
                  const active = isNavActive(pathname, item.href);
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setOpen(false)}
                      className={cn(
                        "flex h-10 items-center gap-3 rounded-[10px] px-3 text-sm font-medium",
                        active ? "bg-primary-soft text-primary" : "text-muted",
                      )}
                    >
                      <Icon size={20} variant={active ? "Bold" : "Linear"} color="currentColor" />
                      {item.label}
                    </Link>
                  );
                })}
              </div>
            ))}
          </nav>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
