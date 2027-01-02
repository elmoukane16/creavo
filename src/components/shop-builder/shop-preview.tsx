"use client";

import * as React from "react";
import { useT } from "@/lib/i18n/use-t";
import { CartProvider } from "@/components/shop/cart-provider";
import { ShopFrame } from "@/components/shop/shop-frame";
import { ShopHome } from "@/components/shop/shop-home";
import { ThemeHome } from "@/components/themes/pages";
import { ThemeFrame } from "@/components/themes/theme-frame";
import { themeOf } from "@/lib/themes/registry";
import { SegmentedFilter } from "@/components/ui/tabs";
import type { PublicShop, ShopCard } from "@/lib/shop/types";

/** The buyer's own components with what is on screen now, saved or not. */
export function ShopPreview({ shop, featured, newest }: { shop: PublicShop; featured: ShopCard[]; newest: ShopCard[] }) {
  const tr = useT();
  const [view, setView] = React.useState<"phone" | "computer">("phone");
  const box = React.useRef<HTMLDivElement>(null);
  const [width, setWidth] = React.useState(390);
  React.useEffect(() => {
    const observer = new ResizeObserver(([e]) => setWidth(e.contentRect.width));
    if (box.current) observer.observe(box.current);
    return () => observer.disconnect();
  }, []);
  const theme = themeOf(shop.theme);
  const full = view === "phone" ? 390 : 1200;
  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="text-sm font-semibold">{tr("Preview")}</h2>
        <SegmentedFilter<"phone" | "computer"> value={view} onChange={setView} options={[{ value: "phone", label: "Phone" }, { value: "computer", label: "Computer" }]} />
      </div>
      <div ref={box} className="max-h-[80dvh] overflow-y-auto rounded-card border border-line" tabIndex={0} role="region" aria-label={tr("Shop preview")}>
        {/* Not clickable: links in here would leave the builder. */}
        <div inert style={{ width: full, zoom: Math.min(1, width / full) }} className="mx-auto">
          <CartProvider slug="preview">{theme ? <ThemeFrame key={view} shop={shop} theme={theme}><ThemeHome shop={shop} theme={theme} featured={featured} newest={newest} /></ThemeFrame> : <ShopFrame shop={shop}><ShopHome shop={shop} featured={featured} newest={newest} /></ShopFrame>}</CartProvider>
        </div>
      </div>
    </div>
  );
}
