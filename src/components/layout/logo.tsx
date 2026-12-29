import Link from "next/link";
import { cn } from "@/lib/utils";

export function Logo({ className }: { className?: string }) {
  return (
    <Link href="/" className={cn("flex items-center gap-2.5", className)} aria-label="CREATIVO home">
      <span className="grid size-8 place-items-center rounded-lg bg-ink text-sm font-bold text-white">
        C<span className="text-accent">.</span>
      </span>
      <span className="text-[15px] font-semibold tracking-[0.18em]">CREATIVO</span>
    </Link>
  );
}