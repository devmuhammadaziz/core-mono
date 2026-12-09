import { Skeleton } from "@/components/ui/Skeleton";

export function ListingCardSkeleton() {
  return (
    <div className="space-y-3">
      <Skeleton className="aspect-[4/3] w-full" />
      <Skeleton className="h-6 w-36 rounded-md" />
      <Skeleton className="h-4 w-48 rounded-md" />
      <Skeleton className="h-4 w-56 rounded-md" />
    </div>
  );
}
