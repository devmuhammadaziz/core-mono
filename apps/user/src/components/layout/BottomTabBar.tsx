"use client";

import { useEffect, useState } from "react";
import { AddSquare, Heart, Home2, Profile, SearchNormal1 } from "iconsax-react";
import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/routing";
import { useAuth } from "@/components/auth/AuthProvider";
import { loadFavoriteIds, onFavoritesChanged } from "@/lib/account-api";
import { cn } from "@/lib/cn";

export function BottomTabBar() {
  const t = useTranslations("tabs");
  const pathname = usePathname();
  const { user, loading } = useAuth();
  const [favoritesCount, setFavoritesCount] = useState(0);
  const profileHref = !user ? "/login" : user.onboardingCompleted ? "/dashboard" : "/onboarding";

  useEffect(() => {
    if (loading || !user) {
      setFavoritesCount(0);
      return;
    }
    let cancel = false;
    function pull() {
      void loadFavoriteIds().then((ids) => {
        if (!cancel) setFavoritesCount(ids.size);
      });
    }
    pull();
    const unsubscribe = onFavoritesChanged(pull);
    return () => {
      cancel = true;
      unsubscribe();
    };
  }, [loading, user]);

  const items = [
    { href: "/", label: t("home"), icon: Home2, match: (p: string) => p === "/" },
    { href: "/listings", label: t("search"), icon: SearchNormal1, match: (p: string) => p.startsWith("/listings") },
    { href: "/post", label: t("post"), icon: AddSquare, match: (p: string) => p.startsWith("/post"), center: true },
    { href: "/favorites", label: t("favorites"), icon: Heart, match: (p: string) => p.startsWith("/favorites"), badge: favoritesCount },
    {
      href: profileHref,
      label: t("profile"),
      icon: Profile,
      match: (p: string) =>
        p.startsWith("/dashboard") || p.startsWith("/profile") || p.startsWith("/onboarding") || p.startsWith("/login"),
    },
  ] as const;

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface pb-[env(safe-area-inset-bottom)] md:hidden"
      aria-label={t("label")}
    >
      <ul className="mx-auto grid h-16 max-w-lg grid-cols-5">
        {items.map((item) => {
          const active = item.match(pathname);
          const Icon = item.icon;
          return (
            <li key={item.label} className="flex">
              <Link
                href={item.href}
                className={cn(
                  "relative flex w-full flex-col items-center justify-center gap-0.5 text-[11px] font-semibold",
                  active ? "text-primary" : "text-muted",
                )}
                aria-current={active ? "page" : undefined}
              >
                {"center" in item && item.center ? (
                  <span className="flex h-11 w-11 items-center justify-center rounded-[12px] bg-ink text-white">
                    <Icon size={24} color="currentColor" variant="Bold" />
                  </span>
                ) : (
                  <span className="relative">
                    <Icon size={24} color="currentColor" variant={active ? "Bold" : "Linear"} />
                    {"badge" in item && item.badge ? (
                      <span className="absolute -right-2 -top-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-white">
                        {item.badge}
                      </span>
                    ) : null}
                  </span>
                )}
                <span className={"center" in item && item.center ? "sr-only" : undefined}>{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
