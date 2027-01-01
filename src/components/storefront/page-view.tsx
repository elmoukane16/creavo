import { Check, ShieldCheck, Truck } from "lucide-react";
import { OrderBar } from "@/components/storefront/order-bar";
import { labels } from "@/lib/storefront/labels";
import { discountPercent, formatPrice } from "@/lib/storefront/price";
import type { PageContent } from "@/lib/storefront/types";
import { cn } from "@/lib/utils";

/** The page a buyer sees. The editor renders the same component as its preview. */
export function PageView({ page, images, storeName, children }: { page: PageContent; images: string[]; storeName?: string; children: React.ReactNode }) {
  const t = labels[page.language];
  const shows = (id: string) => page.sections.includes(id);
  const price = formatPrice(page.price, page.currency, page.language);
  const discount = discountPercent(page.price, page.compareAtPrice);
  // Sizes follow the page's own width (@3xl), not the window's, so the editor's narrow preview shows the phone layout.
  const column = "mx-auto w-full max-w-xl px-5";
  const heading = "mb-4 text-xl font-semibold tracking-tight";

  return (
    <div data-theme="storefront" className="@container">
    <article lang={page.language} className="mx-auto max-w-xl bg-white @3xl:max-w-5xl">
      {storeName && <p className="px-5 pt-5 text-center text-xs font-semibold uppercase tracking-widest text-muted">{storeName}</p>}

      <header className={cn("px-5 pt-5 pb-8 @3xl:px-10 @3xl:py-10", images[0] && "@3xl:grid @3xl:grid-cols-2 @3xl:items-center @3xl:gap-12")}>
        {/* eslint-disable-next-line @next/next/no-img-element -- signed storage links */}
        {images[0] && <img src={images[0]} alt={page.title} fetchPriority="high" className="mb-6 aspect-square w-full rounded-xl bg-cream object-cover @3xl:mb-0" />}
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-balance @3xl:text-4xl">{page.title}</h1>
          {page.headline && <p className="mt-2 text-muted @3xl:mt-3 @3xl:text-lg">{page.headline}</p>}
          <p className="mt-4 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="text-3xl font-semibold tracking-tight whitespace-nowrap">{price}</span>
            {page.compareAtPrice !== null && <span className="flex items-center gap-2 whitespace-nowrap">
              <s className="text-muted">{formatPrice(page.compareAtPrice, page.currency, page.language)}</s>
              {discount > 0 && <span className="rounded-full bg-ink px-2 py-0.5 text-xs font-semibold text-white">−{discount}{page.language === "fr" ? "\u00a0" : ""}%</span>}
            </span>}
          </p>
          <a href="#order" data-order-target className="mt-5 flex min-h-13 items-center justify-center rounded-lg bg-accent-ink px-4 text-center font-semibold text-white transition hover:brightness-90">{t.orderNow}</a>
          <p className="mt-4 flex items-center gap-2 text-sm font-medium"><Truck className="size-4 shrink-0 text-accent-ink" aria-hidden /> {t.cod}</p>
          <p className="mt-1 text-sm text-muted">{t.codNote}</p>
          {page.deliveryNote && <p className="mt-1 text-sm text-muted">{page.deliveryNote}</p>}
        </div>
      </header>

      {shows("gallery") && images.length > 1 && (
        <div className="grid grid-cols-2 gap-2 px-5 pb-8 @3xl:grid-cols-4 @3xl:gap-3 @3xl:px-10">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {images.slice(1).map((src) => <img key={src} src={src} alt="" loading="lazy" className="aspect-square w-full rounded-lg object-cover" />)}
        </div>
      )}

      {shows("benefits") && page.benefits.length > 0 && (
        <section className="bg-cream py-8"><div className={column}>
          <h2 className={heading}>{t.benefits}</h2>
          <ul className="space-y-3">{page.benefits.map((b, i) => <li key={i} className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-accent-ink" />{b}</li>)}</ul>
        </div></section>
      )}

      {shows("description") && page.description && (
        <section className="py-8"><div className={column}><h2 className={heading}>{t.description}</h2><p className="whitespace-pre-line text-muted">{page.description}</p></div></section>
      )}

      {shows("faq") && page.faq.length > 0 && (
        <section className="py-8"><div className={column}>
          <h2 className={heading}>{t.faq}</h2>
          <div className="space-y-2">{page.faq.map((f, i) => <details key={i} className="rounded-lg border border-line"><summary className="cursor-pointer px-4 py-3 font-medium">{f.q}</summary><p className="px-4 pb-4 text-muted">{f.a}</p></details>)}</div>
        </div></section>
      )}

      {shows("guarantee") && page.guarantee && (
        <section className="bg-cream py-8"><div className={cn(column, "flex gap-3")}>
          <ShieldCheck className="size-6 shrink-0" aria-hidden />
          <div><h2 className="font-semibold">{t.guarantee}</h2><p className="mt-1 text-muted">{page.guarantee}</p></div>
        </div></section>
      )}

      <section id="order" data-order-target className="border-t border-line pt-8 pb-[calc(2rem+var(--badge-space))]"><div className={column}>{children}</div></section>
      <OrderBar price={price} note={t.cod} label={t.orderShort} />
    </article>
    </div>
  );
}
