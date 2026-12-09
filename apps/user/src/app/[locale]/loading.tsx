import { ListingCardSkeleton } from "@/components/listings/ListingCardSkeleton";
import { Skeleton } from "@/components/ui/Skeleton";

export default function LocaleLoading() {
  return (
    <div className="mx-auto max-w-[1280px] space-y-8 px-4 py-8 md:px-6 xl:px-8">
      <Skeleton className="h-[420px] w-full rounded-[24px]" />
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 8 }).map((_, index) => (
          <ListingCardSkeleton key={index} />
        ))}
      </div>
    </div>
  );
}
