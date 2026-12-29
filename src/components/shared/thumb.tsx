import { Package } from "lucide-react";
import { cn } from "@/lib/utils";

const tints = ["bg-[#efe9df]", "bg-[#e9ece8]", "bg-[#f3e6dd]", "bg-[#e6e8ee]", "bg-[#f1ece4]"];

/** Placeholder product/asset tile until real media is wired in. */
export function Thumb({ seed = 0, className, label }: { seed?: number; className?: string; label?: string }) {
  return (
    <div className={cn("grid place-items-center rounded-lg text-ink/40", tints[seed % tints.length], className)} aria-label={label} role={label ? "img" : undefined}>
      <Package className="size-1/3 min-h-4 min-w-4" strokeWidth={1.5} />
    </div>
  );
}