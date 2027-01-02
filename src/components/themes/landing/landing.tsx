"use client";

import * as React from "react";
import { Check } from "lucide-react";
import { ContactLinks } from "@/components/shop/contact-links";
import { filled, isEmpty, type Block, type PublicLanding } from "@/lib/landing/blocks";
import { mediaUrl } from "@/lib/shop/links";
import { noteSource } from "@/lib/storefront/source";
import { formatPrice } from "@/lib/storefront/price";
import { safeTint, themeOf } from "@/lib/themes/registry";
import { cn } from "@/lib/utils";
import { AddOn, OrderFields, OrderMessages, ThankYou, Totals } from "../shared/order-parts";
import { BarText, QuantityPicker, usePieces, VariantPicker } from "../shared/pieces";
import { meltClass } from "../shared/strip";
import { useOrder } from "../shared/use-order";

const wrap = "mx-auto w-full max-w-xl px-4 pt-8";
const heading = "mb-4 text-xl font-semibold tracking-tight";

/** One product, no menu, no way out: the opening, the reasons, the offer, the form. The colours are the chosen theme's. */
export function Landing({ page, token = "", preview }: { page: PublicLanding; token?: string; preview?: boolean }) {
  const { shop, product, photos } = page;
  const basics = React.useMemo(() => ({ slug: shop.slug, currency: shop.currency, language: page.language, country: shop.country }), [shop, page.language]);
  const place = React.useMemo(() => ({ shop: shop.slug, page: page.slug }), [shop.slug, page.slug]);
  const p = usePieces(basics, product, place);
  const { t } = p;
  const order = useOrder({ shop: basics, place, main: preview || p.soldOut ? null : p.lines, token });
  React.useEffect(() => { if (!preview) noteSource(`s-${shop.slug}`); }, [preview, shop.slug]);

  // The bar steps aside while the form, with its own button, is on screen.
  const form = React.useRef<HTMLElement>(null);
  const [atForm, setAtForm] = React.useState(false);
  React.useEffect(() => {
    if (!form.current) return;
    const watch = new IntersectionObserver(([e]) => setAtForm(e.isIntersecting), { rootMargin: "0px 0px -72px 0px" });
    watch.observe(form.current);
    return () => watch.disconnect();
  }, [order.placed]);
  const toForm = (e: React.MouseEvent) => { e.preventDefault(); form.current?.scrollIntoView({ behavior: "smooth", block: "start" }); };

  const photo = (id: string | undefined) => (id ? photos[id] : undefined);
  const price = formatPrice(p.price, shop.currency, page.language);
  const Ticks = ({ b }: { b: Block }) => <ul className="space-y-4">{filled(b).map((i, n) => <li key={n} className="flex items-center gap-4"><span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-xl bg-white/80"><Check className="size-5" strokeWidth={3} /></span><p className="min-w-0"><span className="block font-semibold leading-snug">{i.title}</span>{i.text && <span className="block text-sm">{i.text}</span>}</p></li>)}</ul>;

  const draw: Record<Block["type"], (b: Block) => React.ReactNode> = {
    hero: (b) => {
      const pic = photo(b.photo) ?? Object.values(photos)[0];
      return (
        <header className="relative mx-auto flex h-[min(calc(100svh-5.5rem),44rem)] max-w-6xl flex-col pb-4 @3xl:grid @3xl:h-auto @3xl:grid-cols-2 @3xl:grid-rows-[1fr_auto_1fr] @3xl:items-center @3xl:gap-x-12 @3xl:px-8 @3xl:py-10">
          <div className="px-5 pt-7 text-center @3xl:row-start-1 @3xl:self-end @3xl:px-0 @3xl:text-left">
            <h1 className="text-balance text-[2rem] font-semibold leading-[1.12] tracking-tight @3xl:text-6xl">{b.title}</h1>
            {b.text && <p className="mt-2 text-pretty @3xl:mt-4 @3xl:text-lg">{b.text}</p>}
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <div className="min-h-0 flex-1 py-3 @3xl:col-start-2 @3xl:row-span-3 @3xl:row-start-1 @3xl:py-0">{pic && <img src={mediaUrl(pic.l)} alt={product.name} fetchPriority="high" className={cn("mx-auto h-full w-full @3xl:aspect-square @3xl:h-auto", pic.fade ? "object-cover" : "max-w-[calc(100%-2rem)] rounded-3xl object-contain", pic.fade && "t-melt-band", pic.fade === "all" && "@3xl:[mask-image:none]", pic.fade === "band" && "@3xl:rounded-3xl")} />}</div>
          <div className="flex items-center justify-between gap-4 px-4 @3xl:row-start-2 @3xl:justify-start @3xl:gap-8 @3xl:px-0 @3xl:pt-8">
            <p className="leading-tight"><span className="block whitespace-nowrap text-2xl font-semibold tracking-tight @3xl:text-3xl">{price}</span><span className="text-sm">{t.payLater}</span></p>
            {p.soldOut ? <p className="font-semibold">{t.soldOut}</p> : <a href="#order" onClick={toForm} className="t-btn-dark shrink-0">{b.button || t.iOrder}</a>}
          </div>
        </header>
      );
    },
    benefits: (b) => <section className={wrap}>{b.title && <h2 className={heading}>{b.title}</h2>}<Ticks b={b} /></section>,
    box: (b) => <section className={wrap}><h2 className={heading}>{b.title || t.inBox}</h2><Ticks b={b} /></section>,
    steps: (b) => (
      <section className={wrap}><h2 className={heading}>{b.title || t.howTo}</h2>
        <ol className="grid grid-cols-3 gap-2.5">{filled(b).map((i, n) => { const pic = photo(i.photo); return (
          <li key={n}>{/* eslint-disable-next-line @next/next/no-img-element */}
            {pic && <img src={mediaUrl(pic.s)} alt="" width={240} height={240} loading="lazy" className="mb-2 aspect-square w-full rounded-2xl object-cover" />}<p className="font-semibold leading-snug">{n + 1}. {i.title}</p><p className="text-sm">{i.text}</p></li>); })}</ol></section>
    ),
    photo: (b) => { const pic = photo(b.photo); return pic && <figure className="mx-auto max-w-xl pt-8">{/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={mediaUrl(pic.l)} alt={b.text || product.name} loading="lazy" className={cn("aspect-[4/3] w-full", pic.fade ? "object-cover" : "mx-auto max-w-[calc(100%-2rem)] rounded-3xl object-contain", meltClass(pic.fade))} />{b.text && <figcaption className="px-4 pt-2 text-sm">{b.text}</figcaption>}</figure>; },
    compare: (b) => <section className={wrap}>{b.title && <h2 className={heading}>{b.title}</h2>}<div className="grid grid-cols-2 gap-2.5">{b.items!.slice(0, 2).map((i, n) => <div key={n} className="t-card p-4" style={n ? { background: "var(--t-chosen)" } : undefined}><p className="text-sm">{i.title || (n ? t.withIt : t.without)}</p><p className="mt-1 font-medium">{i.text}</p></div>)}</div></section>,
    variants: (b) => p.variants.length > 1 && !p.soldOut && <section className={wrap}><h2 className="text-xl font-semibold tracking-tight">{b.title || t.yourChoice}</h2><VariantPicker p={p} /></section>,
    offers: (b) => !p.soldOut && <section className={wrap}><QuantityPicker p={p} title={b.title || (p.offers.length ? t.yourOffer : undefined)} /></section>,
    form: (b) => (
      <section ref={form} id="order" className={cn(wrap, "scroll-mt-2")}>
        <div className="rounded-3xl bg-white/80 p-4 pt-6">
          <h2 className="mb-4 text-center text-xl font-semibold tracking-tight">{b.title || t.receive}</h2>
          {p.soldOut ? <p className="pb-4 text-center font-semibold">{t.soldOut}</p> : (
            <form method="post" onSubmit={(e) => { e.preventDefault(); void order.submit(e.currentTarget); }} className="space-y-3">
              <OrderFields shop={basics} />
              <AddOn order={order} />
              <Totals order={order} one={p.names.one} many={p.names.many} />
              <OrderMessages order={order} />
              <button type="submit" disabled={preview || order.sending || !order.quote || !order.current} className="t-btn w-full">{order.sending ? "…" : b.button || t.orderNow}</button>
              <p className="pb-1 text-center text-sm">{t.weCall} {t.payLater}.</p>
            </form>
          )}
        </div>
      </section>
    ),
    faq: (b) => <section className={wrap}><h2 className={heading}>{b.title || t.questions}</h2><div className="divide-y divide-[var(--line)] border-t border-[var(--line)]">{filled(b).map((i, n) => <details key={n} className="group" open={n === 0}><summary className="flex min-h-13 cursor-pointer list-none items-center justify-between gap-4 font-medium [&::-webkit-details-marker]:hidden">{i.title}<span aria-hidden className="text-2xl leading-none group-open:hidden">+</span><span aria-hidden className="hidden text-2xl leading-none group-open:block">−</span></summary><p className="whitespace-pre-line pb-4">{i.text}</p></details>)}</div></section>,
  };

  if (order.placed && !preview) return <ThankYou shop={basics} place={place} placed={order.placed} />;
  // The top of the page takes the colour around the first photo, so the photo has no visible border. Without an even edge, the theme's own.
  const opening = page.blocks.find((b) => b.type === "hero");
  const first = photo(opening?.photo) ?? Object.values(photos)[0];
  const theme = themeOf(page.style);
  const tint = first?.fade && theme ? safeTint(first.edge, theme) : undefined;
  return (
    <div className={tint && "t-tinted t-tinted-top"} data-plain={tint ? "" : undefined} style={tint ? { "--t-tint": tint } as React.CSSProperties : undefined}>
      {page.blocks.filter((b) => !b.hidden && !isEmpty(b)).map((b) => <React.Fragment key={b.id}>{draw[b.type]?.(b)}</React.Fragment>)}
      <footer className="mx-auto max-w-xl px-5 pb-6 pt-10 text-sm"><p className="font-semibold">{shop.name}</p><ContactLinks shop={shop} /></footer>
      {!p.soldOut && <div className={cn("t-bar", atForm && "invisible")} inert={atForm}><div><BarText p={p} /><a href="#order" onClick={toForm} className="t-btn">{t.order}</a></div></div>}
    </div>
  );
}
