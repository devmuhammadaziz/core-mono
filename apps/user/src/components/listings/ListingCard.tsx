import Image from "next/image";
import { Gallery, Location } from "iconsax-react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/routing";
import { Badge } from "@/components/ui/Badge";
import { FavoriteButton } from "./FavoriteButton";
import type { ListingCardView } from "@/lib/listing-map";
import { BLUR_DATA_URL, SHOW_VERIFIED_BADGE } from "@/lib/constants";
import { formatArea, formatFloor, formatPrice, formatRoomsLabel } from "@/lib/format";
import { cn } from "@/lib/cn";

type ListingCardProps = {
  listing: ListingCardView;
  priority?: boolean;
  className?: string;
};

export async function ListingCard({
  listing,
  priority,
  className,
}: ListingCardProps) {
  const t = await getTranslations("listing");
  const facts = [
    typeof listing.rooms === "number"
      ? formatRoomsLabel(listing.rooms, { studio: t("studio"), rooms: t("roomsShort") })
      : null,
    typeof listing.area === "number" && listing.area > 0 ? formatArea(listing.area) : null,
    typeof listing.floor === "number" ? formatFloor(listing.floor, listing.floorsTotal ?? listing.floor) : null,
  ]
    .filter((part): part is string => Boolean(part))
    .join(" · ");

  return (
    <article className={cn("group relative", className)}>
      <Link href={`/listings/${listing.id}`} className="block" prefetch>
        <div className="relative mb-3 aspect-[4/3] overflow-hidden rounded-[16px] bg-canvas">
          {listing.coverPhoto ? (
            <Image
              src={listing.coverPhoto}
              alt=""
              fill
              sizes="(max-width: 640px) 78vw, (max-width: 1024px) 45vw, 25vw"
              className="object-cover transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.03]"
              priority={priority}
              placeholder="blur"
              blurDataURL={BLUR_DATA_URL}
            />
          ) : null}
          <div className="absolute left-3 top-3 flex gap-2">
            {SHOW_VERIFIED_BADGE && listing.verified ? (
              <Badge verified>{t("verified")}</Badge>
            ) : null}
          </div>
          <div className="absolute bottom-3 right-3 inline-flex items-center gap-1 rounded-full bg-ink/70 px-2.5 py-1 text-xs font-semibold text-white">
            <Gallery size={16} color="currentColor" variant="Bold" aria-hidden />
            {listing.photoCount}
          </div>
        </div>
        <div className="space-y-1">
          <p className="text-lg font-bold tabular-nums tracking-tight text-ink">
            {formatPrice(listing.price)}
            {listing.dealType === "rent" ? (
              <span className="ml-1 text-sm font-medium text-muted">
                {t("perMonth")}
              </span>
            ) : null}
          </p>
          <p className="text-sm font-medium text-ink">{facts}</p>
          <p className="flex items-center gap-1 truncate text-sm text-muted">
            <Location size={16} color="currentColor" variant="Bold" aria-hidden />
            <span className="truncate">
              {t(`cities.${listing.city}`)} · {t(`districts.${listing.district}`)} ·{" "}
              {listing.address}
            </span>
          </p>
          {listing.isNew ? (
            <p className="text-sm font-semibold text-primary">{t("newToday")}</p>
          ) : null}
        </div>
      </Link>
      <div className="absolute right-3 top-3">
        <FavoriteButton listingId={listing.id} />
      </div>
    </article>
  );
}
