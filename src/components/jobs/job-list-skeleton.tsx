import { Skeleton } from "@/components/ui/skeleton";

export function JobListSkeleton() {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Loading jobs">
      {Array.from({ length: 5 }, (_, index) => <Skeleton key={index} className="h-40 w-full rounded-xl" />)}
    </div>
  );
}
