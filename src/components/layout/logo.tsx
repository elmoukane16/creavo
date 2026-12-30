import Link from "next/link";
import { cn } from "@/lib/utils";

/** tone="dark" is for dark surfaces, such as the sidebar. */
export function Logo({ className, tone = "light" }: { className?: string; tone?: "light" | "dark" }) {
  return (
    <Link href="/" className={cn("flex items-center gap-2.5", tone === "dark" && "text-white", className)} aria-label="STORAVID home">
      <span className={cn("grid size-8 place-items-center rounded-lg text-sm font-bold", tone === "dark" ? "bg-white text-charcoal" : "bg-ink text-white")}>
        <span>S<span className="text-accent">.</span></span>
      </span>
      <span className="text-[15px] font-bold tracking-[0.16em]">STORAVID</span>
    </Link>
  );
}
