"use client";

import { DocumentText, Element3, Heart, Setting2 } from "iconsax-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { cn } from "@/lib/cn";
import { FavoritesPanel, ListingsPanel, OverviewPanel } from "./DashboardPanels";
import { SettingsPanel } from "./SettingsPanel";

export type DashboardTab = "overview" | "listings" | "favorites" | "settings";

const TABS: {
  id: DashboardTab;
  icon: typeof Element3;
}[] = [
  { id: "overview", icon: Element3 },
  { id: "listings", icon: DocumentText },
  { id: "favorites", icon: Heart },
  { id: "settings", icon: Setting2 },
];

export function DashboardShell({ tab }: { tab: DashboardTab }) {
  const t = useTranslations("dashboard");

  return (
    <div className="space-y-8">
      <div className="space-y-5">
        <h1 className="text-[28px] font-bold tracking-[-0.02em] text-ink md:text-[34px] md:leading-10">
          {t("title")}
        </h1>

        <nav
          className="sticky top-[72px] z-30 -mx-4 border-b border-border/60 bg-canvas/95 px-4 backdrop-blur-md md:-mx-6 md:px-6"
          aria-label={t("title")}
        >
          <div className="no-scrollbar flex gap-1 overflow-x-auto">
            {TABS.map(({ id, icon: Icon }) => {
              const href = id === "overview" ? "/dashboard" : `/dashboard?tab=${id}`;
              const active = id === tab;

              return (
                <Link
                  key={id}
                  href={href}
                  className={cn(
                    "group relative inline-flex h-12 shrink-0 items-center gap-2 px-3 text-sm font-semibold whitespace-nowrap transition-colors duration-200 md:px-4",
                    active ? "text-ink" : "text-muted hover:text-ink",
                  )}
                  aria-current={active ? "page" : undefined}
                >
                  <span
                    className={cn(
                      "inline-flex size-8 items-center justify-center rounded-[10px] transition-colors duration-200",
                      active ? "bg-primary-soft text-primary" : "bg-transparent text-muted group-hover:bg-surface group-hover:text-ink",
                    )}
                  >
                    <Icon
                      size={20}
                      color="currentColor"
                      variant={active ? "Bold" : "Linear"}
                      aria-hidden
                    />
                  </span>
                  {t(id)}
                  <span
                    className={cn(
                      "absolute inset-x-3 bottom-0 h-0.5 rounded-full bg-ink transition-opacity duration-200 md:inset-x-4",
                      active ? "opacity-100" : "opacity-0",
                    )}
                    aria-hidden
                  />
                </Link>
              );
            })}
          </div>
        </nav>
      </div>

      {tab === "overview" ? <OverviewPanel /> : null}
      {tab === "listings" ? <ListingsPanel /> : null}
      {tab === "favorites" ? <FavoritesPanel /> : null}
      {tab === "settings" ? <SettingsPanel /> : null}
    </div>
  );
}
