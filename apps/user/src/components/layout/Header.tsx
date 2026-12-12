"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import {
  ArrowDown2,
  Heart,
  Logout,
  Notification,
  ProfileCircle,
  Setting2,
} from "iconsax-react";
import { useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/routing";
import { Button } from "@/components/ui/Button";
import { Avatar } from "@/components/ui/Avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/DropdownMenu";
import { LocaleSwitcher } from "./LocaleSwitcher";
import { AuthSheet } from "@/components/auth/AuthSheet";
import { signOut } from "@/lib/mock-db";
import { useMockStore } from "@/lib/mock-db/store";
import { useMounted } from "@/hooks/useMounted";
import { cn } from "@/lib/cn";

export function Header() {
  const t = useTranslations("nav");
  const session = useMockStore((s) => s.session);
  const mounted = useMounted();
  const [authOpen, setAuthOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const router = useRouter();

  useEffect(() => {
    function onScroll() {
      setScrolled(window.scrollY > 8);
    }
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <>
      <header
        className={cn(
          "sticky top-0 z-40 bg-surface/95 backdrop-blur-sm transition-shadow duration-200",
          scrolled && "shadow-[var(--shadow-float)]"
        )}
      >
        <div className="mx-auto flex h-[72px] max-w-[1280px] items-center justify-between gap-3 px-4 md:px-6 xl:px-8">
          <Link href="/" className="inline-flex shrink-0 items-center" aria-label="Jayla">
            <Image
              src="/brand/jayla-logo.png"
              alt="Jayla"
              width={224}
              height={112}
              className="h-9 w-auto max-w-none object-contain object-left md:h-11"
              style={{ width: "auto" }}
              priority
            />
          </Link>

          <nav className="hidden items-center gap-8 md:flex" aria-label={t("main")}>
            <Link
              href="/listings?dealType=sale"
              className="text-sm font-semibold text-ink hover:text-primary"
            >
              {t("sale")}
            </Link>
            <Link
              href="/listings?dealType=rent"
              className="text-sm font-semibold text-ink hover:text-primary"
            >
              {t("rent")}
            </Link>
            <Link href="/favorites" className="text-sm font-semibold text-ink hover:text-primary">
              {t("favorites")}
            </Link>
          </nav>

          <div className="flex items-center gap-1 sm:gap-2">
            <LocaleSwitcher />
            <Link href="/post" className="hidden md:inline-flex">
              <Button variant="ink" size="sm">
                {t("post")}
              </Button>
            </Link>
            {mounted && session ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className="inline-flex h-10 items-center gap-2 rounded-[12px] px-1.5 hover:bg-canvas"
                  >
                    <Avatar name={session.name} size={36} />
                    <ArrowDown2
                      size={16}
                      color="currentColor"
                      className="hidden sm:block"
                    />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <DropdownMenuLabel>{session.name}</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild>
                    <Link href="/profile/listings" className="menu-item">
                      <ProfileCircle size={20} color="currentColor" />
                      {t("myListings")}
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link href="/favorites" className="menu-item">
                      <Heart size={20} color="currentColor" />
                      {t("favorites")}
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link href="/profile/alerts" className="menu-item">
                      <Notification size={20} color="currentColor" />
                      {t("alerts")}
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link href="/profile/settings" className="menu-item">
                      <Setting2 size={20} color="currentColor" />
                      {t("settings")}
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onSelect={() => {
                      void signOut().then(() => router.push("/"));
                    }}
                  >
                    <Logout size={20} color="currentColor" />
                    {t("logout")}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <Button
                variant="ghost"
                size="sm"
                className="hidden sm:inline-flex"
                onClick={() => setAuthOpen(true)}
              >
                {t("login")}
              </Button>
            )}
          </div>
        </div>
      </header>
      <AuthSheet open={authOpen} onOpenChange={setAuthOpen} />
    </>
  );
}
