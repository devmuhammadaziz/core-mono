"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { cn } from "@/lib/cn";
import { FavoritesPanel, ListingsPanel, OverviewPanel } from "./DashboardPanels";
import { SettingsPanel } from "./SettingsPanel";

export type DashboardTab = "overview" | "listings" | "favorites" | "settings";

const TABS: DashboardTab[] = ["overview", "listings", "favorites", "settings"];

export function DashboardShell({ tab }: { tab: DashboardTab }) {
  const t = useTranslations("dashboard");

  return (
    <div className="space-y-6">
      <h1 className="text-[28px] font-bold tracking-[-0.02em] text-ink">{t("title")}</h1>
      <nav className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4" aria-label={t("title")}>
        {TABS.map((item) => {
          const href = item === "overview" ? "/dashboard" : `/dashboard?tab=${item}`;
          const active = item === tab;
          return (
            <Link
              key={item}
              href={href}
              className={cn(
                "inline-flex h-10 shrink-0 items-center whitespace-nowrap rounded-full px-4 text-sm font-semibold",
                active ? "bg-primary-soft text-primary" : "text-muted hover:bg-surface hover:text-ink",
              )}
              aria-current={active ? "page" : undefined}
            >
              {t(item)}
            </Link>
          );
        })}
      </nav>
      {tab === "overview" ? <OverviewPanel /> : null}
      {tab === "listings" ? <ListingsPanel /> : null}
      {tab === "favorites" ? <FavoritesPanel /> : null}
      {tab === "settings" ? <SettingsPanel /> : null}
    </div>
  );
}
