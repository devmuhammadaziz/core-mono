import { Skeleton } from "@/components/ui/Skeleton";

export default function ListingDetailLoading() {
  return (
    <div className="mx-auto max-w-[1280px] space-y-6 px-4 py-6 md:px-6 xl:px-8">
      <Skeleton className="h-4 w-48 rounded-md" />
      <div className="grid gap-3 md:grid-cols-[2fr_1fr]">
        <Skeleton className="aspect-[4/3] w-full rounded-[16px]" />
        <div className="grid grid-cols-2 gap-3">
          <Skeleton className="aspect-[4/3] rounded-[16px]" />
          <Skeleton className="aspect-[4/3] rounded-[16px]" />
          <Skeleton className="aspect-[4/3] rounded-[16px]" />
          <Skeleton className="aspect-[4/3] rounded-[16px]" />
        </div>
      </div>
      <div className="grid gap-8 md:grid-cols-[1.6fr_1fr]">
        <div className="space-y-4">
          <Skeleton className="h-8 w-3/4 rounded-md" />
          <Skeleton className="h-4 w-1/2 rounded-md" />
          <Skeleton className="h-32 w-full rounded-[16px]" />
        </div>
        <Skeleton className="h-72 w-full rounded-[20px]" />
      </div>
    </div>
  );
}