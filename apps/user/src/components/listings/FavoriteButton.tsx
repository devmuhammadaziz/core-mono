"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { Heart } from "iconsax-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { loadFavoriteIds, toggleFavoriteApi } from "@/lib/account-api";
import { useMounted } from "@/hooks/useMounted";
import { cn } from "@/lib/cn";
import { trackEvent } from "@/lib/telemetry";

const AuthSheet = dynamic(
  () => import("@/components/auth/AuthSheet").then((mod) => mod.AuthSheet),
  { ssr: false },
);

type FavoriteButtonProps = {
  listingId: string;
  className?: string;
};

export function FavoriteButton({ listingId, className }: FavoriteButtonProps) {
  const t = useTranslations("favorites");
  const mounted = useMounted();
  const [active, setActive] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);

  useEffect(() => {
    let cancel = false;
    void loadFavoriteIds().then((ids) => {
      if (!cancel) setActive(ids.has(listingId));
    });
    return () => {
      cancel = true;
    };
  }, [listingId]);

  async function completeToggle() {
    const result = await toggleFavoriteApi(listingId);
    if (result === "unauthorized") {
      setAuthOpen(true);
      return;
    }
    if (result === "error") {
      toast.error(t("error"));
      return;
    }
    setActive(result === "added");
    if (result === "added") trackEvent("favorite_add", { listingId });
    toast.success(result === "added" ? t("added") : t("removed"));
  }

  function onClick(event: React.MouseEvent) {
    event.preventDefault();
    event.stopPropagation();
    void completeToggle();
  }

  return (
    <>
      <button
        type="button"
        onClick={onClick}
        className={cn(
          "inline-flex size-11 items-center justify-center rounded-full bg-white/80 text-ink shadow-sm backdrop-blur-sm transition-transform duration-200 hover:scale-105",
          mounted && active && "text-primary",
          className,
        )}
        aria-label={active ? t("remove") : t("add")}
        aria-pressed={active}
      >
        <Heart size={20} color="currentColor" variant={active ? "Bold" : "Linear"} />
      </button>
      {authOpen ? (
        <AuthSheet open={authOpen} onOpenChange={setAuthOpen} intent="favorite" onSuccess={() => void completeToggle()} />
      ) : null}
    </>
  );
}
