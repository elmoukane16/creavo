"use client";

import * as React from "react";
import { Check, Star } from "lucide-react";
import { parcelPhoto, piecePhotos } from "@/lib/landing/parcel";
import { choiceOf, isEmpty, filled, pairsOf, type Block, type BlockItem, type PublicLanding } from "@/lib/landing/blocks";
import { paletteStyle } from "@/lib/landing/palette";
import { promises, wordsOf } from "@/lib/landing/words";
import { whatsappLink } from "@/lib/crm/summary";
import { noteSource } from "@/lib/storefront/source";
import { formatPrice } from "@/lib/storefront/price";
import { supabaseKey, supabaseUrl } from "@/lib/supabase/env";
import { safeTint, themeOf } from "@/lib/themes/registry";
import { cn } from "@/lib/utils";
import { AddOn, OrderFields, OrderMessages, ThankYou } from "../shared/order-parts";
import { PieceList, BarText, QuantityPicker, usePieces, VariantPicker } from "../shared/pieces";
import { Dots, useStrip } from "../shared/strip";
import { useOrder } from "../shared/use-order";
import { Panel } from "./panel";
import { Choice } from "./choice";
import { Clip } from "./clip";
import { pictureOf } from "./picture";
import { NumberList, Numbers, SidePoints, sideBySide } from "./points";
import { Standing } from "./standing";

const wrap = "mx-auto w-full max-w-xl px-4 pt-9";
const heading = "text-balance text-[1.6rem] font-semibold leading-[1.15] tracking-tight";
/** Sent even while the page is closing. Only a name from a short list, nothing about the person. */
const note = (page: string, kind: "left" | "opened", key: string) => { try { void fetch(`${supabaseUrl}/rest/v1/rpc/note_page_event`, { method: "POST", keepalive: true, headers: { apikey: supabaseKey, Authorization: `Bearer ${supabaseKey}`, "Content-Type": "application/json" }, body: JSON.stringify({ p_page: page, p_kind: kind, p_key: key }) }).catch(() => undefined); } catch { /* not counted */ } };

/** The seller talking to one buyer: their problem, the answer, the proof, the doubts, then the order. Every button opens the form at once. */
export function Landing({ page, token = "", preview }: { page: PublicLanding; token?: string; preview?: boolean }) {
  const { shop, product, photos, palette, reviews } = page;
  const w = React.useMemo(() => wordsOf(page.language, page.voice, product.name), [page.language, page.voice, product.name]);
  const basics = React.useMemo(() => ({ slug: shop.slug, currency: shop.currency, language: page.language, country: shop.country }), [shop, page.language]);
  const place = React.useMemo(() => ({ shop: shop.slug, page: page.slug }), [shop.slug, page.slug]);
  const p = usePieces(basics, product, place);
  const pressed = React.useRef("form");
  const order = useOrder({ shop: basics, place, main: preview || p.soldOut ? null : p.lines, token, button: () => pressed.current });
  const [open, setOpen] = React.useState(false);
  const [changing, setChanging] = React.useState(false);
  const [reading, setReading] = React.useState<{ title: string; text: string } | null>(null);
  const body = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => { if (!preview) noteSource(`s-${shop.slug}`); }, [preview, shop.slug]);

  // The bar leaves while a form or a large button is on screen. The deepest section reached is noted once, when the page is left.
  const [busy, setBusy] = React.useState(true);
  const done = !!order.placed;
  React.useEffect(() => {
    const root = body.current;
    if (!root) return;
    const near = new Set<Element>();
    const watch = new IntersectionObserver((list) => { for (const e of list) if (e.isIntersecting) near.add(e.target); else near.delete(e.target); setBusy(near.size > 0); }, { threshold: 0.35 });
    root.querySelectorAll("[data-order-target]").forEach((x) => watch.observe(x));
    let deepest = -1, sent = preview;
    const sections = [...root.querySelectorAll<HTMLElement>("[data-part]")];
    const depth = new IntersectionObserver((list) => { for (const e of list) if (e.isIntersecting) deepest = Math.max(deepest, sections.indexOf(e.target as HTMLElement)); }, { rootMargin: "0px 0px -35% 0px" });
    sections.forEach((x) => depth.observe(x));
    const leave = () => { if (sent || deepest < 0) return; sent = true; note(page.slug, "left", sections[deepest].dataset.part!); };
    window.addEventListener("pagehide", leave);
    return () => { watch.disconnect(); depth.disconnect(); window.removeEventListener("pagehide", leave); };
  }, [done, page.slug, page.blocks, preview]);

  // Before the scripts arrive on a slow line, the same link simply goes down to the form in the page.
  const openFrom = (key: string, e: React.MouseEvent) => { e.preventDefault(); pressed.current = key; setChanging(false); setOpen(true); if (!preview) note(page.slug, "opened", key); };
  const pic = (ref: string | undefined, size: "s" | "l" = "l", cut = false) => pictureOf(ref, page, size, cut);
  const money = (n: number) => formatPrice(n, shop.currency, page.language);
  const hero = page.blocks.find((b) => b.type === "hero");

  // The page follows the colour the buyer chose, when the merchant wants it to.
  const byColor = p.variant?.color ? palette.byColor?.[p.variant.color] : undefined;
  const own = palette.source === "theme" ? {} : paletteStyle(byColor ?? palette.tokens), coloured = Object.keys(own).length > 0;
  const ids = Object.keys(photos);
  const choice = page.blocks.some((b) => b.type === "choice" && !b.hidden) ? choiceOf(p.variants) : null;
  /** The product photo behind a variant, by its place in the list. */
  const idOf = (n: number | null | undefined) => (n == null ? undefined : ids.find((id) => photos[id].l === product.photos?.[n]?.l));
  const main = (!choice && byColor && p.variant?.photo != null && product.photos?.[p.variant.photo] ? ids.find((id) => photos[id].l === product.photos![p.variant!.photo!].l) : undefined) ?? (hero?.photo && photos[hero.photo] ? hero.photo : ids[0]);
  const first = photos[main], theme = themeOf(page.style), dots = theme?.look.dots;
  // With the theme's colours, the top of the page takes the colour around the photo instead, so the photo has no visible border.
  const tint = !coloured && first?.fade && theme && !page.cutouts[main] ? safeTint(first.edge, theme) : undefined;
  /** Drawn as part of the page, not as a component of its own: it must not be rebuilt each time something changes. */
  const big = (from: string, text?: string) => p.soldOut ? null : (
    <div data-order-target className="pt-6 text-center"><a href="#order" role="button" onClick={(e) => openFrom(from, e)} className="t-btn min-h-15 w-full text-lg">{text || w.want}</a><p className="mt-2.5">{money(p.price)}, {w.pay}</p></div>
  );
  /** Cut out and standing on its own shadow, or the whole photo in a soft frame. Never half of each. */
  const shown = (id: string, eager = false, soft = !coloured) => {
    if (page.cutouts[id]) return <Standing cut={page.cutouts[id]} alt={product.name} eager={eager} />;
    const melt = photos[id]?.fade && soft;
    /* eslint-disable-next-line @next/next/no-img-element */
    return <div className={cn("h-full", !melt && "grid grid-rows-[minmax(0,1fr)] place-items-center px-4")}><img src={pic(id)} alt={product.name} width={1080} height={1080} {...(eager ? { fetchPriority: "high" as const } : { loading: "lazy" as const })} className={melt ? "t-melt-band size-full object-cover" : "h-auto max-h-full w-auto max-w-full rounded-3xl"} /></div>;
  };
  const offer = <><VariantPicker p={p} dots={dots} /><QuantityPicker p={p} apart={!!choice} /></>;
  const quote = order.quote;
  /** In the panel the button stays at the bottom, above the keyboard, whatever field is being filled. */
  const form = (pinned: boolean) => (
    <form method="post" onSubmit={(e) => { e.preventDefault(); void order.submit(e.currentTarget); }} className="space-y-3">
      <OrderFields order={order} place={w.place} />
      <AddOn order={order} />
      {quote && <p className={cn("flex items-baseline justify-between gap-4 px-1", !order.current && "opacity-60")}><span className="min-w-0">{quote.delivery === null ? p.t.beforeDelivery : p.t.atDoor}<span className="block text-muted">{w.delivery}{page.language === "fr" ? "\u00a0" : ""}: {quote.delivery === null ? p.t.deliveryAsk : quote.delivery === 0 ? p.t.deliveryFree.toLowerCase() : money(quote.delivery)}</span></span><strong className="whitespace-nowrap text-xl tracking-tight">{money(quote.total)}</strong></p>}
      <OrderMessages order={order} />
      <div className={cn(pinned && "sticky z-10 bg-[var(--t-paper)] pt-2 [--edge:max(1rem,env(safe-area-inset-bottom),var(--badge-space))] bottom-[calc(-1*var(--edge))] pb-[var(--edge)]")}><button type="submit" disabled={preview || order.sending || !quote || !order.current} className="t-btn min-h-14 w-full text-lg">{order.sending ? "…" : w.send}</button></div>
      <p className={cn("text-center", pinned && "!mt-0")}>{w.call}</p>
    </form>
  );

  const draw: Record<Block["type"], (b: Block) => React.ReactNode> = {
    hero: (b) => (
      <header className="mx-auto max-w-6xl @3xl:grid @3xl:grid-cols-2 @3xl:items-center @3xl:gap-x-12 @3xl:px-8 @3xl:py-8">
        <div className="flex h-[min(calc(var(--screen,100svh)-1rem),47rem)] flex-col pb-3 @max-3xl:min-h-[34rem] @3xl:contents">
          <div className="px-5 pt-7 text-center @3xl:col-start-1 @3xl:self-end @3xl:px-0 @3xl:text-left"><h1 className="text-balance text-[2.1rem] font-semibold leading-[1.12] tracking-tight @3xl:text-6xl">{b.title}</h1>{b.text && <p className="mt-2.5 text-pretty text-lg">{b.text}</p>}</div>
          <div className="min-h-0 flex-1 py-3 @3xl:col-start-2 @3xl:row-span-2 @3xl:row-start-1 @3xl:aspect-square">{main && shown(main, true)}</div>
          <div data-order-target className="flex items-center justify-between gap-2 px-4 @3xl:col-start-1 @3xl:justify-start @3xl:gap-8 @3xl:self-start @3xl:px-0 @3xl:pt-8">
            <p className="leading-tight"><span className="block whitespace-nowrap text-[1.7rem] font-semibold tracking-tight">{money(p.price)}</span><span className="tracking-tight">{w.payLong}</span></p>
            {p.soldOut ? <p className="font-semibold">{p.t.soldOut}</p> : <a href="#order" role="button" onClick={(e) => openFrom("hero", e)} className="t-btn min-h-14 shrink-0 !px-5 text-lg">{b.button || w.order}</a>}
          </div>
        </div>
        {reviews.rating && <p className="mx-4 mt-1 inline-flex items-center gap-2 rounded-full bg-white/75 px-4 py-2 font-medium @3xl:mx-0"><Star aria-hidden className="size-4 fill-current" />{reviews.rating.average.toLocaleString(page.language === "fr" ? "fr-FR" : "en-US")} / 5, {w.reviewCount(reviews.rating.count)}</p>}
      </header>
    ),
    compare: (b) => (
      <section className={wrap}>
        {b.title && <h2 className={heading}>{b.title}</h2>}{b.text && <p className="mt-2">{b.text}</p>}
        <div className={cn("grid grid-cols-2 gap-3", (b.title || b.text) && "mt-5")}>
          <p className="text-center font-semibold">{w.today}</p><p className="text-center font-semibold">{w.withThis}</p>
          {pairsOf(b).flatMap((pair, n) => pair.map((i, side) => {
            // With the large choice, the answer shows the version the buyer chose. The second time closer, so the two pictures differ.
            const follows = !!choice && side === 1 && !!i.photo && !!photos[i.photo] && p.variant?.photo != null, src = pic(follows ? idOf(p.variant!.photo) ?? i.photo : i.photo, "s"); return (
            <figure key={`${n}${side}`} className={cn("flex flex-col overflow-hidden rounded-2xl", side ? "border-2 border-[var(--t-chosen-line)] bg-white/80" : "bg-[#e6e3e0] text-[#3c3a38]")}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {src && <img src={src} alt="" width={240} height={200} loading="lazy" data-follows={follows || undefined} className={cn("aspect-[6/5] w-full object-cover", !side && "grayscale")} />}
              <figcaption className="px-3 py-2.5 font-medium leading-snug">{i.text}</figcaption>
            </figure>); }))}
        </div>
        {big("compare", b.button)}
      </section>
    ),
    show: (b) => {
      const ref = b.photo && (photos[b.photo] || b.photo.includes("/")) ? b.photo : main, points = filled(b).slice(0, 3), cut = page.cutouts[ref];
      return (
        <section className={wrap}>
          <h2 className={heading}>{b.title || w.show}</h2>{b.text && <p className="mt-2 text-pretty">{b.text}</p>}
          {b.video ? <div className="mt-4"><Clip video={b.video} picture={pic(b.photo)} seconds={b.seconds} label={w.watch} name={`${w.watch}, ${product.name}`} /></div> : sideBySide(cut, points) ? <SidePoints cut={cut} points={points} alt={product.name} /> : ref && <>
            {/* The whole photo at its own shape, so each number stays on its spot. */}
            <div className="relative mx-auto mt-4 w-full max-w-72">{cut ? <div style={{ aspectRatio: cut.ratio }}><Standing cut={cut} alt={product.name}><Numbers points={points} box={cut.box} /></Standing></div>
              /* eslint-disable-next-line @next/next/no-img-element */
              : <><img src={pic(ref)} alt={product.name} loading="lazy" className="block w-full rounded-3xl" /><Numbers points={points} /></>}</div><NumberList points={points} /></>}
          {big("show", b.button)}
        </section>
      );
    },
    choice: (b) => { if (!choice) return null; const label = product.labels?.[choice.axis] || p.t.option[choice.axis], id = idOf(p.variant?.photo) ?? main; return (
      <section className={wrap}><h2 className={heading}>{b.title || w.yours(label)}</h2>{b.text && <p className="mt-2">{b.text}</p>}
        <Choice p={p} axis={choice.axis} name={label} words={(v) => b.items?.find((i) => i.title === v)?.text.trim() ?? ""} photoOf={(n, size) => pic(idOf(n), size)} shown={id && shown(id)} />
        {big("choice", b.button)}</section>); },
    box: (b) => { const own = parcelPhoto(b, p), each = own ? [] : piecePhotos(p, main && page.cutouts[main] ? main : undefined, idOf); return <section className={wrap}><h2 className={heading}>{b.title || w.inParcel}</h2>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {own && <img data-parcel={own} src={pic(own)} alt="" loading="lazy" className="mt-4 h-auto w-full rounded-3xl" />}
      {each.length > 0 && <div className={cn("mt-4 grid gap-2.5", each.length === 1 ? "mx-auto w-3/5" : each.length === 2 ? "grid-cols-2" : "grid-cols-3")}>{each.map((id, i) => <figure key={i} data-parcel={id} className="text-center">{page.cutouts[id] ? <div className="aspect-square"><Standing cut={page.cutouts[id]} alt="" /></div>
        /* eslint-disable-next-line @next/next/no-img-element */
        : <img src={pic(id, "s")} alt="" loading="lazy" className="aspect-square w-full rounded-2xl object-cover" />}{p.variants.length > 0 && <figcaption className="mt-1.5 leading-tight">{[p.pieces[i].color, p.pieces[i].size, p.pieces[i].model].filter(Boolean).join(" / ")}</figcaption>}</figure>)}</div>}
      {p.count > 1 && <p className="mt-4 font-semibold">{p.count} {p.names.many}. {w.forEach(p.names.one)}</p>}<ul className="mt-4 space-y-3.5">{filled(b).map((i, n) => <li key={n} className="flex items-start gap-3.5"><span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-xl bg-white/80"><Check className="size-5" strokeWidth={3} /></span><p className={cn("leading-snug", !i.text && "self-center")}><strong className="block font-semibold">{i.title}</strong>{i.text}</p></li>)}</ul></section>; },
    reviews: (b) => <Spoken title={b.title || w.reviews} page={page} />,
    offers: (b) => !p.soldOut && <section className={wrap}><h2 className={heading}>{b.title || w.howMany}</h2><div className="-mt-1">{choice ? <><VariantPicker p={p} dots={dots} skip={choice.axis} /><QuantityPicker p={p} apart /></> : offer}</div></section>,
    form: (b) => {
      const list = promises(shop.guarantee, w);
      return (
        <section id="order" data-order-target className="mx-auto w-full max-w-xl px-2 pt-6">
          <div className="rounded-[2rem] bg-(image:--t-dark) p-2 text-white">
            {list.length > 0 && <ul className="space-y-2.5 px-4 pb-5 pt-5">{list.map((x) => <li key={x} className="flex items-start gap-3"><Check aria-hidden className="mt-0.5 size-5 shrink-0" strokeWidth={3} />{x}</li>)}</ul>}
            <div className="rounded-3xl bg-[var(--t-paper)] p-3.5 pt-5 text-[var(--ink)]"><h2 className="mb-4 text-center text-[1.35rem] font-semibold tracking-tight">{b.title || w.where}</h2>{p.soldOut ? <p className="pb-4 text-center font-semibold">{p.t.soldOut}</p> : form(false)}</div>
          </div>
        </section>
      );
    },
    more: (b) => {
      const list: BlockItem[] = [...filled(b).filter((i) => i.text.trim() || parcelPhoto(i, p)), ...(shop.deliveryNote ? [{ title: w.when, text: shop.deliveryNote }] : [])];
      return <section className={wrap}><h2 className={heading}>{b.title || w.more}</h2><div className="mt-4 space-y-2.5">{list.map((i, n) => <details key={n} className="t-card group px-4"><summary className="flex min-h-15 cursor-pointer list-none items-center justify-between gap-4 py-2 font-semibold [&::-webkit-details-marker]:hidden">{i.title}<span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-xl bg-white text-xl"><span className="group-open:hidden">+</span><span className="hidden group-open:block">−</span></span></summary>{parcelPhoto(i, p) && /* eslint-disable-next-line @next/next/no-img-element */
        <img data-parcel={i.photo} src={pic(i.photo)} alt="" loading="lazy" className="mb-3 h-auto w-full rounded-2xl" />}{i.text && <p className="whitespace-pre-line pb-4">{i.text}</p>}</details>)}</div></section>;
    },
    steps: (b) => <section className={wrap}><h2 className={heading}>{b.title || w.steps}</h2><Three b={b} pic={pic} numbered /></section>,
    benefits: (b) => <section className={wrap}><h2 className={heading}>{b.title || w.benefits}</h2><Three b={b} pic={pic} /></section>,
    foryou: (b) => <section className={wrap}><h2 className={heading}>{b.title || w.forYou}</h2><ul className="mt-4 space-y-2.5">{filled(b).map((i, n) => <li key={n} className="flex items-start gap-3"><Check aria-hidden className="mt-0.5 size-5 shrink-0" strokeWidth={3} />{i.title}</li>)}</ul></section>,
    imagine: (b) => { const src = pic(b.photo); return <section className={wrap}><h2 className={heading}>{b.title || w.imagine}</h2><p className="mt-2">{b.text}</p>{/* eslint-disable-next-line @next/next/no-img-element */}
      {src && <img src={src} alt="" loading="lazy" className="mt-4 aspect-[3/2] w-full rounded-3xl object-cover" />}</section>; },
  };

  const style = (tint ? { ...own, "--t-tint": tint } : own) as React.CSSProperties;
  if (order.placed && !preview) return <div className="t-landing t-page t-page-strong min-h-dvh" style={own as React.CSSProperties}><ThankYou shop={basics} place={place} placed={order.placed} voice={page.voice}><p className="mt-7 text-center"><button type="button" onClick={order.again} className="t-link min-h-11 font-medium">{p.t.seeAgain}</button></p></ThankYou></div>;
  const wa = shop.whatsapp ? whatsappLink(shop.whatsapp) : null;
  const papers = [[w.delivery, shop.deliveryNote], [w.returns, shop.returnsNote], [w.terms, promises(shop.guarantee, w).join("\n")], [w.privacy, w.privacyText]].filter(([, text]) => text);
  return (
    <div ref={body} className={cn("t-landing t-page t-page-strong", tint && "t-tinted t-tinted-top")} data-plain={tint ? "" : undefined} style={style}>
      {page.blocks.filter((b) => !b.hidden && !isEmpty(b, { reviews: reviews.list.length, delivery: !!shop.deliveryNote })).map((b) => <div key={b.id} data-part={b.type}>{draw[b.type]?.(b)}</div>)}
      <footer data-part="end" className="mx-auto max-w-xl px-5 pb-6 pt-8 text-center">
        <p className="font-semibold">{shop.name}</p>
        <ul className="flex flex-wrap justify-center gap-x-5">{wa && <li><a href={wa} target="_blank" rel="noopener noreferrer" className="t-link flex min-h-11 items-center">WhatsApp</a></li>}{papers.map(([title, text]) => <li key={title}><button type="button" onClick={() => setReading({ title, text })} className="t-link min-h-11">{title}</button></li>)}</ul>
      </footer>
      {!p.soldOut && <div className={cn("t-bar", busy && "invisible")} inert={busy}><div><BarText p={p} /><a href="#order" role="button" onClick={(e) => openFrom("bar", e)} className="t-btn">{p.t.order}</a></div></div>}
      <Panel open={open && !order.placed} onClose={() => setOpen(false)} label={w.panel} close={w.close}>
        <div className="mb-3 flex items-center gap-3 pr-12">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {main && <img src={pic(idOf(p.variant?.photo) ?? main, "s")} alt="" width={60} height={60} className="size-15 shrink-0 rounded-2xl object-cover" />}
          <p className="min-w-0 flex-1 leading-tight"><strong className="block font-semibold">{p.count} {p.count > 1 ? p.names.many : p.names.one}</strong>{p.variant && <span className="block">{[...new Set(p.pieces.map((c) => [c.color, c.size, c.model].filter(Boolean).join(" / ")))].join(", ")}</span>}<span className="whitespace-nowrap">{p.total === null ? "…" : money(p.total)}</span></p>
          <button type="button" aria-expanded={changing} onClick={() => setChanging(!changing)} className="t-link min-h-11 shrink-0 font-medium">{changing ? w.done : w.change}</button>
        </div>
        {!changing && choice && p.count > 1 && <div className="mb-4 rounded-3xl bg-white/70 px-3 pb-3"><PieceList p={p} /></div>}
        {changing && <div className="mb-4 rounded-3xl bg-white/70 px-3 pb-4">{offer}</div>}
        {form(true)}
      </Panel>
      <Panel open={!!reading} onClose={() => setReading(null)} label={reading?.title ?? ""} close={w.close}><h2 className="pr-12 text-xl font-semibold">{reading?.title}</h2><p className="whitespace-pre-line pb-4 pt-3">{reading?.text}</p></Panel>
    </div>
  );
}

function Three({ b, pic, numbered }: { b: Block; pic: (ref: string | undefined, size?: "s" | "l") => string; numbered?: boolean }) {
  return <ol className="mt-4 grid grid-cols-3 gap-2.5">{filled(b).slice(0, 3).map((i, n) => { const src = pic(i.photo, "s"); return <li key={n}>{/* eslint-disable-next-line @next/next/no-img-element */}
    {src && <img src={src} alt="" width={240} height={240} loading="lazy" className="mb-2 aspect-square w-full rounded-2xl object-cover" />}<p className="font-semibold leading-snug">{numbered && `${n + 1}. `}{i.title}</p>{i.text && <p className="leading-snug">{i.text}</p>}</li>; })}</ol>;
}

/** One review on screen, the others a swipe away. Only the ones left from a delivered order say so. */
function Spoken({ title, page }: { title: string; page: PublicLanding }) {
  const w = wordsOf(page.language, page.voice), list = page.reviews.list;
  const { ref, at, onScroll, go } = useStrip(list.length);
  return (
    <section aria-label={title} className={wrap}>
      <h2 className={heading}>{title}</h2>
      <ul ref={ref} onScroll={onScroll} className="t-strip mt-4 items-start gap-4">{list.map((r) => (
        <li key={r.id} className="t-card p-5"><p aria-label={`${r.rating} / 5`} className="flex gap-0.5">{[1, 2, 3, 4, 5].map((n) => <Star key={n} aria-hidden className={cn("size-5", n <= r.rating ? "fill-current" : "opacity-30")} />)}</p><blockquote className="mt-2.5 line-clamp-5 whitespace-pre-line">{r.body}</blockquote>
          <p className="mt-3 flex items-center gap-3"><span aria-hidden className="grid size-11 place-items-center rounded-full bg-(image:--t-chosen) font-semibold">{r.name[0]?.toUpperCase()}</span><span className="leading-tight"><strong className="block font-semibold">{r.name}</strong>{[r.city, r.delivered && w.delivered].filter(Boolean).join(", ")}</span></p></li>))}</ul>
      <div className="mt-3 flex justify-center"><Dots count={list.length} at={at} onGo={go} label={w.review} /></div>
    </section>
  );
}
