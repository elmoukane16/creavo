import Link from "next/link";
import { PackageCheck, PhoneCall, ShoppingBag } from "lucide-react";
import { categoryName, categorySlug, shopLabels } from "@/lib/shop/labels";
import { mediaUrl } from "@/lib/shop/links";
import type { PublicShop, ShopCard, ShopSection } from "@/lib/shop/types";
import { cn } from "@/lib/utils";
import { ProductGrid } from "./product-grid";

const wrap = "mx-auto w-full max-w-6xl px-4 @3xl:px-8";
export const shopButton = "inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-[var(--shop)] px-6 font-semibold text-white transition hover:brightness-90 disabled:opacity-60";

export function ShopHome({ shop, featured, newest }: { shop: PublicShop; featured: ShopCard[]; newest: ShopCard[] }) {
  const t = shopLabels[shop.language];
  const base = `/s/${shop.slug}`;
  const heading = "mb-4 text-xl font-semibold tracking-tight @3xl:text-2xl";
  const bold = shop.layout === "bold";

  const sections: Record<ShopSection, () => React.ReactNode> = {
    cover: () => (
      <section className={cn(bold ? "bg-[var(--shop)] text-white" : "bg-cream")}>
        <div className={cn("grid items-center @3xl:grid-cols-2", bold ? "" : "mx-auto max-w-6xl @3xl:px-8 @3xl:py-10")}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {shop.coverPath && <img src={mediaUrl(shop.coverPath)} alt="" fetchPriority="high" className={cn("w-full object-cover @3xl:order-last", bold ? "aspect-[4/3] @3xl:aspect-square @3xl:max-h-[34rem]" : "aspect-[4/3] @3xl:rounded-xl")} />}
          <div className={cn("px-5 py-9", bold ? "@3xl:px-16" : "@3xl:pl-0 @3xl:pr-12", !shop.coverPath && "@3xl:col-span-2 @3xl:text-center")}>
            <h1 className={cn("font-semibold tracking-tight text-balance", bold ? "text-4xl @3xl:text-6xl" : "text-3xl @3xl:text-5xl")}>{shop.name}</h1>
            {shop.tagline && <p className={cn("mt-3 text-lg text-pretty", !bold && "text-muted")}>{shop.tagline}</p>}
            <Link href={`${base}/products`} prefetch={false} className={cn(shopButton, "mt-6", bold && "bg-white text-ink")}>{t.shopNow}</Link>
          </div>
        </div>
      </section>
    ),
    featured: () => featured.length > 0 && <section className={cn(wrap, "pt-10")}><h2 className={heading}>{t.featured}</h2><ProductGrid shop={shop} products={featured} /></section>,
    categories: () => shop.categories.length > 1 && (
      <section className={cn(wrap, "pt-10")}>
        <h2 className={heading}>{t.categories}</h2>
        <ul className="flex flex-wrap gap-2">
          {shop.categories.map((c) => <li key={c}><Link href={`${base}/c/${categorySlug(c)}`} prefetch={false} className="flex min-h-11 items-center rounded-lg border border-muted/50 px-4 text-sm font-medium hover:border-ink">{categoryName(c, shop.language)}</Link></li>)}
        </ul>
      </section>
    ),
    newest: () => newest.length > 0 && (
      <section className={cn(wrap, "pt-10")}>
        <div className="flex items-baseline justify-between gap-4"><h2 className={heading}>{t.newest}</h2><Link href={`${base}/products`} prefetch={false} className="text-sm font-medium underline underline-offset-4">{t.seeAll}</Link></div>
        <ProductGrid shop={shop} products={newest} />
      </section>
    ),
    steps: () => (
      <section className={cn(wrap, "pt-10")}>
        <h2 className={heading}>{t.steps}</h2>
        <ol className="grid gap-4 @3xl:grid-cols-3">
          {[[ShoppingBag, t.step1], [PhoneCall, t.step2], [PackageCheck, t.step3]].map(([Icon, text], i) => {
            const I = Icon as typeof ShoppingBag;
            return <li key={i} className="flex items-center gap-3"><I className="size-6 shrink-0 text-[var(--shop)]" aria-hidden /><span>{text as string}</span></li>;
          })}
        </ol>
      </section>
    ),
    about: () => shop.about && <section className={cn(wrap, "pt-10")}><h2 className={heading}>{t.about}</h2><p className="max-w-prose whitespace-pre-line text-muted">{shop.about}</p></section>,
  };

  return (
    <>
      {!shop.sections.includes("cover") && <h1 className="sr-only">{shop.name}</h1>}
      {shop.sections.map((id) => <div key={id}>{sections[id]?.()}</div>)}
    </>
  );
}
