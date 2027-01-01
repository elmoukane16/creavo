import { Package } from "lucide-react";
import { cn } from "@/lib/utils";

const tints = ["bg-cream", "bg-raised", "bg-accent-soft", "bg-field", "bg-line"];

/** Placeholder product/asset tile until real media is wired in. */
export function Thumb({ seed = 0, className, label }: { seed?: number; className?: string; label?: string }) {
  return (
    <div className={cn("grid place-items-center rounded-field text-field-line", tints[seed % tints.length], className)} aria-label={label} role={label ? "img" : undefined}>
      <Package className="size-1/3 min-h-4 min-w-4" strokeWidth={1.5} />
    </div>
  );
}