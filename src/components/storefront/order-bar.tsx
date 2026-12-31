"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Keeps the price and the order button in reach on phones. It steps aside while the main
 * order button or the form is on screen. Sticky rather than fixed, so it also stays inside the editor's preview.
 */
export function OrderBar({ price, note, label }: { price: string; note: string; label: string }) {
  const bar = React.useRef<HTMLDivElement>(null);
  const [shown, setShown] = React.useState(false);

  React.useEffect(() => {
    const targets = bar.current?.closest("article")?.querySelectorAll("[data-order-target]");
    if (!targets?.length) return;
    const onScreen = new Set<Element>();
    const observer = new IntersectionObserver((entries) => {
      for (const e of entries) {
        // The form counts as soon as it appears; a button only once all of it can be tapped.
        if (e.target.matches("a") ? e.intersectionRatio >= 0.99 : e.isIntersecting) onScreen.add(e.target);
        else onScreen.delete(e.target);
      }
      setShown(onScreen.size === 0);
      // The lowest strip does not count: Netlify's badge floats there (--badge-space in globals.css).
    }, { rootMargin: "0px 0px -68px 0px", threshold: [0, 0.99] });
    targets.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={bar} className="sticky bottom-0 z-10 h-0 @3xl:hidden">
      <div
        inert={!shown}
        className={cn(
          "absolute inset-x-0 bottom-0 flex items-center justify-between gap-4 border-t border-line bg-white px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom),var(--badge-space))] transition duration-200 motion-reduce:transition-none",
          shown ? "opacity-100" : "translate-y-2 opacity-0",
        )}
      >
        <p className="min-w-0 leading-tight">
          <span className="block text-lg font-semibold whitespace-nowrap">{price}</span>
          <span className="block text-xs text-muted">{note}</span>
        </p>
        <a href="#order" className="flex min-h-12 shrink-0 items-center rounded-lg bg-accent-ink px-6 font-semibold text-white transition hover:brightness-90">{label}</a>
      </div>
    </div>
  );
}
