import type { ListingCardView } from "@/lib/data-access";
import { ListingCard } from "./ListingCard";
import { cn } from "@/lib/cn";

type ListingGridProps = {
  listings: ListingCardView[];
  /** Mobile becomes a horizontal snap rail */
  railOnMobile?: boolean;
};

export function ListingGrid({ listings, railOnMobile }: ListingGridProps) {
  if (railOnMobile) {
    return (
      <div className="relative">
        <div className="hide-scrollbar flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2 md:hidden">
          {listings.map((listing, index) => (
            <ListingCard
              key={listing.id}
              listing={listing}
              priority={index < 2}
              className="w-[78%] shrink-0 snap-start"
            />
          ))}
        </div>
        <div className="pointer-events-none absolute inset-y-0 right-0 hidden w-10 bg-gradient-to-l from-surface to-transparent max-md:block" />
        <div className="hidden gap-6 md:grid md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {listings.map((listing, index) => (
            <ListingCard
              key={listing.id}
              listing={listing}
              priority={index < 2}
            />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
      )}
    >
      {listings.map((listing, index) => (
        <ListingCard
          key={listing.id}
          listing={listing}
          priority={index < 2}
        />
      ))}
    </div>
  );
}
