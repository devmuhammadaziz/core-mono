"use client";

import { useEffect, useState } from "react";
import { Heart } from "iconsax-react";
import { useTranslations } from "next-intl";
import type { ListingCardDTO } from "@core/shared-types";
import { Link } from "@/i18n/routing";
import { AuthSheet } from "@/components/auth/AuthSheet";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { ClientListingCard } from "@/components/listings/ClientListingCard";
import { ListingCardSkeleton } from "@/components/listings/ListingCardSkeleton";
import { getFavoriteListings } from "@/lib/mock-db";
import { useMockStore } from "@/lib/mock-db/store";

export default function FavoritesPage() {
  const t = useTranslations("favoritesPage");
  const session = useMockStore((s) => s.session);
  const favorites = useMockStore((s) => s.favorites);
  const [items, setItems] = useState<ListingCardDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [authOpen, setAuthOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      if (!session) {
        setItems([]);
        setLoading(false);
        return;
      }
      setLoading(true);
      const data = await getFavoriteListings();
      if (!cancelled) {
        setItems(data);
        setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [session, favorites]);

  if (!session) {
    return (
      <div className="mx-auto max-w-[1280px] px-4 py-10 md:px-6">
        <EmptyState
          icon={<Heart size={24} color="currentColor" variant="Bold" />}
          title={t("guestTitle")}
          description={t("guestBody")}
          actionLabel={t("signIn")}
          onAction={() => setAuthOpen(true)}
        />
        <AuthSheet open={authOpen} onOpenChange={setAuthOpen} intent="favorite" />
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
