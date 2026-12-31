import Link from "next/link";
import { Search } from "lucide-react";
import { categoryName, categorySlug, shopLabels } from "@/lib/shop/labels";
import { mediaUrl, telLink, whatsappLink } from "@/lib/shop/links";
import type { PublicShop } from "@/lib/shop/types";
import { CartLink } from "./cart-link";

/** Header and footer around every shop page. Sizes follow the shop's own width, so the builder's phone preview is true. */
export function ShopFrame({ shop, children }: { shop: PublicShop; children: React.ReactNode }) {
  const t = shopLabels[shop.language];
  const base = `/s/${shop.slug}`;
  const nav = "flex min-h-11 items-center whitespace-nowrap px-3 text-sm font-medium hover:underline";
  return (
    <div lang={shop.language} style={{ "--shop": shop.accent } as React.CSSProperties} className="@container flex min-h-full flex-col bg-white text-ink">
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 @3xl:flex-nowrap @3xl:px-8">
          <Link href={base} prefetch={false} className="flex min-h-11 min-w-0 flex-1 items-center gap-3 @3xl:flex-none">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {shop.logoPath && <img src={mediaUrl(shop.logoPath)} alt="" className="h-10 w-auto max-w-32 object-contain" />}
            <span className="truncate text-lg font-semibold tracking-tight">{shop.name}</span>
          </Link>
          <form action={`${base}/products`} role="search" className="order-last flex w-full @3xl:order-none @3xl:mx-auto @3xl:max-w-md">
            <input name="q" type="search" maxLength={80} aria-label={t.search} placeholder={t.search} className="h-11 min-w-0 flex-1 rounded-l-lg border border-r-0 border-muted/50 px-3 text-base" />
            <button aria-label={t.searchButton} className="grid w-12 place-items-center rounded-r-lg bg-[var(--shop)] text-white"><Search className="size-5" /></button>
          </form>
          <CartLink href={`${base}/cart`} label={t.cart} />
        </div>
        <nav aria-label={t.menu} className="mx-auto w-full max-w-6xl overflow-x-auto px-1 [scrollbar-width:none] @3xl:px-5">
          <ul className="flex">
            <li><Link href={`${base}/products`} prefetch={false} className={nav}>{t.all}</Link></li>
            {shop.categories.map((c) => <li key={c}><Link href={`${base}/c/${categorySlug(c)}`} prefetch={false} className={nav}>{categoryName(c, shop.language)}</Link></li>)}
          </ul>
        </nav>
      </header>

      <main className="flex-1">{children}</main>

      <footer className="mt-12 border-t border-line bg-cream pt-10 pb-[calc(2.5rem+var(--badge-space))]">
        <div className="mx-auto grid w-full max-w-6xl gap-8 px-5 text-sm @3xl:grid-cols-3 @3xl:px-8">
          <div><p className="font-semibold">{shop.name}</p>{shop.tagline && <p className="mt-1 text-muted">{shop.tagline}</p>}</div>
          <div>
            <p className="font-semibold">{t.contact}</p>
            {shop.phone && <a href={telLink(shop.phone)} className="flex min-h-11 items-center underline underline-offset-4">{t.phone}: {shop.phone}</a>}
            {shop.whatsapp && <a href={whatsappLink(shop.whatsapp)} target="_blank" rel="noreferrer" className="flex min-h-11 items-center underline underline-offset-4">WhatsApp: {shop.whatsapp}</a>}
          </div>
          <div>
            <p className="font-semibold">{t.cod}</p>
            <Link href={`${base}/info`} prefetch={false} className="flex min-h-11 items-center underline underline-offset-4">{t.info}</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
