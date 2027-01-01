"use client";

import { useT } from "@/lib/i18n/use-t";
import { Skeleton } from "@/components/ui/skeleton";

/** The outline of a page while it loads. */
export function PageSkeleton() {
  return (
    <div role="status" aria-label={useT()("Loading")}>
      <Skeleton className="h-8 w-64" />
      <Skeleton className="mb-8 mt-3 h-4 w-96 max-w-full" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-32" />)}
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Skeleton className="h-72 lg:col-span-2" />
        <Skeleton className="h-72" />
      </div>
    </div>
  );
}