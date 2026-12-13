import { ListingCardSkeleton } from "@/components/listings/ListingCardSkeleton";
import { Skeleton } from "@/components/ui/Skeleton";

export default function ListingsLoading() {
  return (
    <div className="mx-auto max-w-[1280px] space-y-6 px-4 py-6 md:px-6 xl:px-8">
      <Skeleton className="h-8 w-64 rounded-lg" />
      <Skeleton className="h-12 w-full rounded-full" />
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
        {Array.from({ length: 6 }).map((_, index) => (
          <ListingCardSkeleton key={index} />
        ))}
      </div>
    </div>
  );
}
