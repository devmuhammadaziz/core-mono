import { PageHeader } from "@/components/console/PageHeader";
import { Skeleton } from "@/components/ui/Skeleton";

export default function ConsoleLoading() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Loading" description="Fetching the latest admin data." />
      <div className="grid gap-4 md:grid-cols-3">
        <Skeleton className="h-[132px]" />
        <Skeleton className="h-[132px]" />
        <Skeleton className="h-[132px]" />
      </div>
      <Skeleton className="h-[320px]" />
    </div>
  );
}
