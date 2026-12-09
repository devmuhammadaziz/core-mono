"use client";

import { useQuery } from "@tanstack/react-query";
import type { AdminAlertDTO } from "@core/shared-types";
import { Notification } from "iconsax-react";
import { bffJson } from "@/lib/bff-client";
import { formatRelative } from "@/lib/format";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/DropdownMenu";
import { ScrollArea } from "@/components/ui/ScrollArea";

export function AlertsBell() {
  const query = useQuery({
    queryKey: ["alerts", "open"],
    queryFn: () => bffJson<{ data: AdminAlertDTO[] }>("alerts?status=open&limit=8"),
    refetchInterval: 30_000,
  });
  const alerts = query.data?.data ?? [];
  const count = alerts.length;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="relative inline-flex size-10 items-center justify-center rounded-[12px] text-ink hover:bg-canvas" aria-label="Open alerts">
        <Notification size={20} color="currentColor" />
        {count > 0 ? (
          <span className="absolute right-1 top-1 inline-flex min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-semibold text-white">
            {count > 9 ? "9+" : count}
          </span>
        ) : null}
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-[320px] p-2">
        <p className="menu-label">Alerts</p>
        {query.isError ? <p className="px-3 py-4 text-sm text-danger">Could not load alerts.</p> : null}
        {!query.isError && alerts.length === 0 ? <p className="px-3 py-4 text-sm text-muted">No open alerts.</p> : null}
        <ScrollArea className="max-h-[320px]">
          {alerts.map((alert) => (
            <DropdownMenuItem key={alert.id} className="h-auto items-start whitespace-normal py-2">
              <span className="flex min-w-0 flex-col">
                <span className="truncate text-sm font-medium text-ink">{alert.title}</span>
                <span className="text-xs text-muted">{formatRelative(alert.createdAt)}</span>
              </span>
            </DropdownMenuItem>
          ))}
        </ScrollArea>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
