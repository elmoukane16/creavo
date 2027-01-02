"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeft, Heart, Home, LifeBuoy, Menu, Search, ShoppingBag } from "lucide-react";
import { useCart } from "@/components/shop/cart-provider";
import { cartCount } from "@/lib/shop/cart";
import { categoryName, categorySlug } from "@/lib/shop/labels";
import { themeLabels } from "@/lib/shop/labels-theme";
import { mediaUrl } from "@/lib/shop/links";
import type { PublicShop } from "@/lib/shop/types";
import { cn } from "@/lib/utils";

/** Where the buyer is. Inside the builder's preview the address is the merchant's, which counts as the home page. */
function useSpot(base: string) {
  const path = usePathname() ?? "";
  const rest = path.startsWith(`${base}/`) ? path.slice(base.length + 1) : "";
  return { home: rest === "", ordering: rest.startsWith("products/") || rest === "cart" || rest === "checkout", rest };
}

export function TopBar({ shop }: { shop: PublicShop }) {
  const t = themeLabels[shop.language], base = `/s/${shop.slug}`;
  const { home, rest } = useSpot(base);
  const count = cartCount(useCart().lines ?? []);
  const menu = React.useRef<HTMLDetailsElement>(null);
  const shut = () => { if (menu.current) menu.current.open = false; };
  const links = <>{[[`${base}/products`, t.seeAll], ...shop.categories.map((c) => [`${base}/c/${categorySlug(c)}`, categoryName(c, shop.language)]), [`${base}/info`, t.help]].map(([href, text]) => <li key={href}><Link href={href} prefetch={false} onClick={shut} className="flex min-h-11 items-center whitespace-nowrap px-3 font-medium hover:underline">{text}</Link></li>)}</>;
  const back = rest === "checkout" ? `${base}/cart` : rest.startsWith("products/") ? `${base}/products` : base;
  return (
    <header className="relative z-30 mx-auto flex w-full max-w-6xl items-center gap-3 px-4 pt-4 @3xl:px-8">
      {!home && <Link href={back} prefetch={false} aria-label={t.back} className="t-round @3xl:hidden"><ArrowLeft className="size-5" /></Link>}
      <details ref={menu} className={cn("@3xl:hidden", !home && "hidden")}>
        <summary aria-label={t.menu} className="t-round cursor-pointer list-none [&::-webkit-details-marker]:hidden"><Menu className="size-5" /></summary>
        <div className="absolute inset-x-4 top-[4.25rem] rounded-3xl bg-white p-3 shadow-xl">
          <form action={`${base}/products`} role="search" className="flex items-center gap-2 rounded-full border border-[var(--field-line)] pl-4"><Search className="size-4 shrink-0" aria-hidden /><input name="q" type="search" maxLength={80} aria-label={t.search} placeholder={t.search} className="h-11 min-w-0 flex-1 rounded-full bg-transparent text-base" /></form>
          <ul className="mt-2">{links}</ul>
        </div>
      </details>
      <Link href={base} prefetch={false} className="flex min-h-11 min-w-0 flex-1 items-center justify-center gap-2 text-xl font-semibold tracking-tight @3xl:flex-none @3xl:text-2xl">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {shop.logoPath && <img src={mediaUrl(shop.logoPath)} alt="" className="h-9 w-auto max-w-28 object-contain" />}
        <span className="t-title truncate">{shop.name}</span>
      </Link>
      <nav aria-label={t.menu} className="hidden min-w-0 flex-1 @3xl:block"><ul className="flex flex-wrap justify-center">{links}</ul></nav>
      <Link href={`${base}/saved`} prefetch={false} aria-label={t.saved} className="t-round @max-3xl:hidden"><Heart className="size-5" /></Link>
      <Link href={`${base}/cart`} prefetch={false} aria-label={`${t.cart} (${count})`} className="t-round relative"><ShoppingBag className="size-5" />{count > 0 && <span aria-hidden className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-[var(--ink)] px-1 text-[11px] font-semibold text-white tabular-nums">{count}</span>}</Link>
    </header>
  );
}

/** The phone's menu at the bottom. It leaves while someone is ordering, where the total and its button take that place. */
export function TabBar({ shop }: { shop: PublicShop }) {
  const t = themeLabels[shop.language], base = `/s/${shop.slug}`;
  const { ordering, rest } = useSpot(base);
  if (ordering) return null;
  const tabs = [["", t.home, Home], ["products", t.search, Search], ["saved", t.saved, Heart], ["info", t.help, LifeBuoy]] as const;
  return (
    <nav aria-label={t.menu} className="t-bar @3xl:hidden">
      <ul className="!px-2">{tabs.map(([to, text, Icon]) => { const on = rest === to; return <li key={to}><Link href={to ? `${base}/${to}` : base} prefetch={false} aria-label={text} aria-current={on ? "page" : undefined} className={cn("flex min-h-12 min-w-12 items-center justify-center gap-2 rounded-full px-3 text-sm font-semibold", on && "bg-(image:--t-chosen) px-5")}><Icon className="size-5" aria-hidden />{on && <span>{text}</span>}</Link></li>; })}</ul>
    </nav>
  );
}
