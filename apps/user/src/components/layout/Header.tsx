"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/routing";
import { Button } from "@/components/ui/Button";
import { LocaleSwitcher } from "./LocaleSwitcher";
import { useAuth } from "@/components/auth/AuthProvider";
import { UserMenu } from "./UserMenu";
import { cn } from "@/lib/cn";

const AuthSheet = dynamic(
  () => import("@/components/auth/AuthSheet").then((mod) => mod.AuthSheet),
  { ssr: false },
);

export function Header() {
  const t = useTranslations("nav");
  const { user, loading } = useAuth();
  const [authOpen, setAuthOpen] = useState(false);
  const [intent, setIntent] = useState<"default" | "post">("default");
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

  function onPost() {
    if (loading) return;
    if (!user) {
      setIntent("post");
      setAuthOpen(true);
      return;
    }
    if (!user.onboardingCompleted) {
      router.push("/onboarding");
      return;
    }
    router.push("/post");
  }

  return (
    <>
      <header
        className={cn(
          "sticky top-0 z-40 bg-surface/95 backdrop-blur-sm transition-shadow duration-200",
          scrolled && "shadow-[var(--shadow-float)]",
        )}
      >
        <div className="mx-auto flex h-[72px] max-w-[1280px] items-center justify-between gap-3 px-4 md:px-6 xl:px-8">
          <Link href="/" className="inline-flex shrink-0 items-center" aria-label="Jayla">
            <Image
              src="/brand/jayla-logo.png"
              alt="Jayla"
              width={256}
              height={144}
              className="h-9 w-auto max-w-none object-contain object-left md:h-11"
              style={{ width: "auto" }}
              priority
            />
          </Link>

          <nav className="hidden items-center gap-8 md:flex" aria-label={t("main")}>
            <Link href="/listings?dealType=sale" className="text-sm font-semibold text-ink hover:text-primary">
              {t("sale")}
            </Link>
            <Link href="/listings?dealType=rent" className="text-sm font-semibold text-ink hover:text-primary">
              {t("rent")}
            </Link>
            <Link href="/favorites" className="text-sm font-semibold text-ink hover:text-primary">
              {t("favorites")}
            </Link>
          </nav>

          <div className="flex items-center gap-1 sm:gap-2">
            <LocaleSwitcher />
            <Button variant="ink" size="sm" className="hidden md:inline-flex" onClick={onPost}>
              {t("post")}
            </Button>
            {loading ? <span className="hidden h-10 w-16 sm:inline-block" aria-hidden /> : null}
            {!loading && user ? <UserMenu user={user} /> : null}
            {!loading && !user ? (
              <Button
                variant="ghost"
                size="sm"
                className="hidden sm:inline-flex"
                onClick={() => {
                  setIntent("default");
                  setAuthOpen(true);
                }}
              >
                {t("login")}
              </Button>
            ) : null}
          </div>
        </div>
      </header>
      <AuthSheet open={authOpen} onOpenChange={setAuthOpen} intent={intent} />
    </>
  );
}
