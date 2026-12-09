"use client";

import { useState, useTransition } from "react";
import { Heart } from "iconsax-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { AuthSheet } from "@/components/auth/AuthSheet";
import { toggleFavorite } from "@/lib/mock-db";
import { useMockStore } from "@/lib/mock-db/store";
import { useMounted } from "@/hooks/useMounted";
import { cn } from "@/lib/cn";
import { trackEvent } from "@/lib/telemetry";

type FavoriteButtonProps = {
  listingId: string;
  className?: string;
};

export function FavoriteButton({ listingId, className }: FavoriteButtonProps) {
  const t = useTranslations("favorites");
  const mounted = useMounted();
  const session = useMockStore((s) => s.session);
  const favorites = useMockStore((s) => s.favorites);
  const setPendingAction = useMockStore((s) => s.setPendingAction);
  const active = mounted && favorites.includes(listingId);
  const [authOpen, setAuthOpen] = useState(false);
  const [, startTransition] = useTransition();

  async function completeToggle() {
    const next = await toggleFavorite(listingId);
    if (next) trackEvent("favorite_add", { listingId });
    toast.success(next ? t("added") : t("removed"));
  }

  function onClick(event: React.MouseEvent) {
    event.preventDefault();
    event.stopPropagation();
    if (!session) {
      setPendingAction({ type: "favorite", listingId });
      setAuthOpen(true);
      return;
    }
    startTransition(() => {
      void completeToggle();
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={onClick}
        className={cn(
          "inline-flex size-11 items-center justify-center rounded-full bg-white/80 text-ink shadow-sm backdrop-blur-sm transition-transform duration-200 hover:scale-105",
          active && "text-primary",
          className
        )}
        aria-label={active ? t("remove") : t("add")}
        aria-pressed={active}
      >
        <Heart size={20} color="currentColor" variant={active ? "Bold" : "Linear"} />
      </button>
      <AuthSheet
        open={authOpen}
        onOpenChange={setAuthOpen}
        intent="favorite"
        onSuccess={() => {
          void completeToggle();
        }}
      />
    </>
  );
}
