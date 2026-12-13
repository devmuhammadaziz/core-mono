"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import type { AdminUserDTO } from "@core/shared-types";
import { IdleTimeout } from "@/components/shell/IdleTimeout";
import { Sidebar } from "@/components/shell/Sidebar";
import { Topbar } from "@/components/shell/Topbar";

const CommandPalette = dynamic(
  () => import("@/components/shell/CommandPalette").then((mod) => mod.CommandPalette),
  { ssr: false },
);
const ShortcutsDialog = dynamic(
  () => import("@/components/shell/ShortcutsDialog").then((mod) => mod.ShortcutsDialog),
  { ssr: false },
);

export function AppShell({ me, children }: { me: AdminUserDTO; children: React.ReactNode }) {
  const [palette, setPalette] = useState(false);
  const [shortcuts, setShortcuts] = useState(false);
  const locked = me.mustChangePassword;

  return (
    <div className="flex min-h-screen bg-canvas">
      {locked ? null : <Sidebar />}
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar me={me} locked={locked} onSearch={() => setPalette(true)} />
        <main className="mx-auto w-full max-w-[1440px] flex-1 px-6 py-6 md:px-8">{children}</main>
      </div>
      {locked || !palette ? null : (
        <CommandPalette open={palette} onOpenChange={setPalette} onShortcuts={() => { setPalette(false); setShortcuts(true); }} />
      )}
      {locked || !shortcuts ? null : (
        <ShortcutsDialog open={shortcuts} onOpenChange={setShortcuts} />
      )}
      <IdleTimeout />
    </div>
  );
}
