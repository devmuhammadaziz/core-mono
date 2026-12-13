"use client";

import { useEffect, useState } from "react";
import { Heart } from "iconsax-react";
import { useTranslations } from "next-intl";
import type { ListingCardView } from "@/lib/listing-map";
import { Link } from "@/i18n/routing";
import { AuthSheet } from "@/components/auth/AuthSheet";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { ClientListingCard } from "@/components/listings/ClientListingCard";
import { ListingCardSkeleton } from "@/components/listings/ListingCardSkeleton";
import { loadFavoriteCards, onFavoritesChanged } from "@/lib/account-api";

export default function FavoritesPage() {
  const t = useTranslations("favoritesPage");
  const [items, setItems] = useState<ListingCardView[]>([]);
  const [loading, setLoading] = useState(true);
  const [guest, setGuest] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let cancel = false;
    async function load() {
      setLoading(true);
      const data = await loadFavoriteCards();
      if (cancel) return;
      if (data === "unauthorized") {
        setGuest(true);
        setItems([]);
      } else {
        setGuest(false);
        setItems(data);
      }
      setLoading(false);
    }
    void load();
    const unsubscribe = onFavoritesChanged(() => {
      if (!cancel) void load();
    });
    return () => {
      cancel = true;
      unsubscribe();
    };
  }, [version]);

  if (!loading && guest) {
    return (
      <div className="mx-auto max-w-[1280px] px-4 py-10 md:px-6">
        <EmptyState
          icon={<Heart size={24} color="currentColor" variant="Bold" />}
          title={t("guestTitle")}
          description={t("guestBody")}
          actionLabel={t("signIn")}
          onAction={() => setAuthOpen(true)}
        />
        <AuthSheet
          open={authOpen}
          onOpenChange={setAuthOpen}
          intent="favorite"
          onSuccess={() => setVersion((value) => value + 1)}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1280px] space-y-6 px-4 py-8 md:px-6 xl:px-8">
      <h1 className="text-[28px] font-bold tracking-[-0.02em] text-ink">{t("title")}</h1>
      {loading ? (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <ListingCardSkeleton key={i} />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="space-y-4">
          <EmptyState
            icon={<Heart size={24} color="currentColor" variant="Bold" />}
            title={t("emptyTitle")}
            description={t("emptyBody")}
          />
          <div className="flex justify-center">
            <Link href="/listings">
              <Button>{t("browse")}</Button>
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {items.map((listing) => (
            <ClientListingCard key={listing.id} listing={listing} />
          ))}
        </div>
      )}
    </div>
  );
}
