import Link from "next/link";
import { cn } from "@/lib/utils";

export function Logo({ className }: { className?: string }) {
  return (
    <Link href="/" className={cn("flex items-center gap-2.5", className)} aria-label="STORAVID home">
      <span className={"grid size-8 place-items-center rounded-field bg-ink text-sm font-bold text-paper"}>
        <span>S<span className="text-accent">.</span></span>
      </span>
      <span className="text-[15px] font-bold tracking-[0.16em]">STORAVID</span>
    </Link>
  );
}
