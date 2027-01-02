import Link from "next/link";
import { categoryName, categorySlug, shopLabels } from "@/lib/shop/labels";
import { themeLabels } from "@/lib/shop/labels-theme";
import { mediaUrl } from "@/lib/shop/links";
import type { PublicShop, ShopCard, ShopSection } from "@/lib/shop/types";
import { cn } from "@/lib/utils";
import type { Theme } from "@/lib/themes/registry";
import { Cards } from "./cards";
import { Trust } from "./pieces";
import { Slideshow } from "./slideshow";

/** One or two products: the title stays above its centred cards. */
const few = (n: number) => (n <= 2 ? "@2xl:max-w-[52rem]" : "");
const wrap = "mx-auto w-full max-w-6xl px-4 pt-7 @3xl:px-8 @3xl:pt-12";

export function Home({ shop, theme, featured, newest }: { shop: PublicShop; theme: Theme; featured: ShopCard[]; newest: ShopCard[] }) {
  const t = themeLabels[shop.language], s = shopLabels[shop.language], base = `/s/${shop.slug}`;
  const slides = shop.slides?.length ? shop.slides : [{ id: "first", phone: shop.coverPath, desktop: shop.coverPath, title: shop.tagline || shop.name, text: "", button: s.shopNow, link: "products" }];
  const photoOf = (c: string) => [...newest, ...featured].find((p) => p.category === c && p.image)?.image;
  const title = (text: string, href?: string) => <div className="mb-3 flex items-baseline justify-between gap-4 @3xl:mb-5"><h2 className="text-xl font-semibold tracking-tight @3xl:text-3xl">{text}</h2>{href && <Link href={href} prefetch={false} className="t-link inline-flex min-h-11 items-center text-sm">{t.seeAll}</Link>}</div>;

  const sections: Partial<Record<ShopSection, () => React.ReactNode>> = {
    categories: () => shop.categories.length > 1 && (theme.look.round ? (
      <section aria-label={t.categories} className={wrap}>
        <ul className="-mx-4 flex gap-3 overflow-x-auto px-4 [scrollbar-width:none] @3xl:mx-0 @3xl:justify-center @3xl:gap-10">
          {shop.categories.map((c) => {
            const photo = photoOf(c);
            return <li key={c} className="w-21 shrink-0 grow @3xl:w-28 @3xl:grow-0"><Link href={`${base}/c/${categorySlug(c)}`} prefetch={false} className="flex flex-col items-center gap-2 text-center text-sm leading-tight">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {photo ? <img src={mediaUrl(photo)} alt="" width={96} height={96} loading="lazy" className="aspect-square w-19 rounded-full object-cover @3xl:w-24" /> : <span aria-hidden className="aspect-square w-19 rounded-full bg-(image:--t-chosen) @3xl:w-24" />}
              <span className="text-balance">{categoryName(c, shop.language)}</span></Link></li>;
          })}
        </ul>
      </section>
    ) : (
      <section className={wrap}>
        {title(t.categories, `${base}/products`)}
        <ul className="-mx-4 flex gap-2.5 overflow-x-auto px-4 [scrollbar-width:none] @3xl:mx-0 @3xl:flex-wrap @3xl:px-0">
          {shop.categories.map((c) => {
            const photo = photoOf(c);
            return <li key={c} className="shrink-0"><Link href={`${base}/c/${categorySlug(c)}`} prefetch={false} className="t-card flex min-h-16 items-center gap-2 overflow-hidden pl-4 text-sm font-semibold"><span className={photo ? "" : "pr-4"}>{categoryName(c, shop.language)}</span>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {photo && <img src={mediaUrl(photo)} alt="" width={64} height={64} loading="lazy" className="size-16 object-cover [mask-image:linear-gradient(90deg,transparent,#000_35%)]" />}</Link></li>;
          })}
        </ul>
      </section>
    )),
    newest: () => newest.length > 0 && <section className={cn(wrap, few(newest.length))}>{title(theme.look.discover ? t.discover : t.newest, `${base}/products`)}<Cards shop={shop} products={newest} /></section>,
    featured: () => featured.length > 0 && <section className={cn(wrap, few(featured.length))}>{title(t.featured)}<Cards shop={shop} products={featured} /></section>,
    steps: () => <section className={wrap}><div className="mx-auto max-w-xl"><Trust language={shop.language} /></div></section>,
    about: () => shop.about && <section className={wrap}>{title(s.about)}<p className="max-w-prose whitespace-pre-line">{shop.about}</p></section>,
  };
  return (
    <>
      {shop.sections.includes("cover") ? <Slideshow shop={shop.slug} slides={slides} language={shop.language} fallback={theme.hero} heading={shop.name} /> : <h1 className="sr-only">{shop.name}</h1>}
      {shop.sections.map((id) => <div key={id}>{sections[id]?.()}</div>)}
    </>
  );
}
