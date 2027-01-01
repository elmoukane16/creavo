import { cn } from "@/lib/utils";

export function Skeleton({ className }: { className?: string }) {
  return <div data-skeleton className={cn("animate-pulse rounded-lg bg-cream", className)} aria-hidden />;
}