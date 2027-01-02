"use client";

import * as React from "react";
import { Banknote, Phone, Truck } from "lucide-react";
import { choose, dotOf, firstChoice, linesOf, optionsOf, variantOf, type Axis, type Choice } from "@/lib/shop/choices";
import { themeLabels } from "@/lib/shop/labels-theme";
import { mediaUrl } from "@/lib/shop/links";
import type { PublicShop, ShopProduct } from "@/lib/shop/types";
import { formatPrice } from "@/lib/storefront/price";
import type { PageLanguage } from "@/lib/storefront/types";
import { cn } from "@/lib/utils";
import { useOfferView, useQuote, type Place } from "./use-quote";

export type ShopBasics = Pick<PublicShop, "slug" | "currency" | "language" | "country">;
/** "21 000", for places where the currency is written just below or beside. */
export const bare = (n: number, currency: string, language: PageLanguage) => formatPrice(n, currency, language).replace(/^[^\d-]+|[^\d]+$/g, "");

/** How many pieces, which choice for each, and what they cost. Shared by the product page and the landing page. */
export function usePieces(shop: ShopBasics, product: ShopProduct, place: Place) {
  const t = themeLabels[shop.language];
  const variants = product.variants ?? [];
  const offers = (variants.length ? variants.find((v) => !v.soldOut)?.offers : product.offers) ?? [];
  const [pieces, setPieces] = React.useState<Choice[]>(() => [firstChoice(variants)]);
  const [split, setSplit] = React.useState(false);
  const count = pieces.length;
  const same = pieces.every((p) => p.color === pieces[0].color && p.size === pieces[0].size && p.model === pieces[0].model);
  const variant = variantOf(variants, pieces[0]);
  const price = variant?.price ?? product.price;
  const lines = linesOf(product, pieces);
  // Identical pieces were already priced by the database with the page; a mix is asked for.
  const known = (n: number) => { const o = (variant?.offers ?? product.offers ?? []).find((x) => x.quantity === n); return o ?? { quantity: n, total: price * n, saved: 0 }; };
  const exact = same && (count === 1 || offers.some((o) => o.quantity === count) || !offers.some((o) => o.quantity <= count));
  const { quote, current } = useQuote(place, exact ? null : lines);
  const total = exact ? known(count).total : quote?.goods ?? null;
  const stock = variant ? variant.stock ?? null : product.stock ?? null;
  const names = { one: product.labels?.one || t.one, many: product.labels?.many || t.many };
  useOfferView(shop.slug, product.id, "quantity", offers.length > 0);
  return {
    t, shop, product, variants, offers, pieces, split, count, variant, price, lines, total, settled: exact || current, stock, names, known,
    soldOut: product.soldOut || (variants.length > 0 && (!variant || variant.soldOut)),
    /** The large choice: every piece while they are the same, only the first once the buyer has mixed them. */
    pickMain: (axis: keyof Choice, value: string) => setPieces(pieces.map((p, i) => (same || i === 0 ? choose(variants, p, axis, value) : p))),
    setCount: (n: number) => setPieces(Array.from({ length: n }, (_, i) => pieces[i] ?? pieces[0])),
    pick: (at: number | "all", axis: keyof Choice, value: string) => setPieces(pieces.map((p, i) => (at === "all" || at === i ? choose(variants, p, axis, value) : p))),
    setSplit: (on: boolean) => { setSplit(on); if (!on) setPieces(pieces.map(() => pieces[0])); },
  };
}
export type Pieces = ReturnType<typeof usePieces>;

/** One option of one piece. Always buttons with their name, never a list that opens. */
function Options({ p, at, compact, dots, skip }: { p: Pieces; at: number | "all"; compact?: boolean; /** Colours as dots even when they have photos. */ dots?: boolean; /** Already chosen higher on the page. */ skip?: Axis }) {
  const current = p.pieces[at === "all" ? 0 : at];
  const name = React.useId();
  const photos = p.product.photos ?? [];
  return (
    <>
      {optionsOf(p.variants, current).filter((o) => o.axis !== skip).map(({ axis, values }) => {
        const title = p.product.labels?.[axis] || p.t.option[axis];
        // A dot alone when every colour is known by its name; the chosen name is always written above.
        const plain = axis === "color" && (compact || dots) && values.length > 1 && values.every((v) => dotOf(v.value));
        if (plain) return (
          <fieldset key={axis} className={compact ? "" : "mt-5"}>
            <legend className={cn("text-sm", compact ? "sr-only" : "mb-2")}>{title}{p.shop.language === "fr" ? "\u00a0" : ""}: <strong className="font-semibold">{current[axis]}</strong></legend>
            <div className="-ml-1 flex flex-wrap gap-1.5">{values.map((v) => <label key={v.value} title={v.value} className="t-dot" data-off={v.state !== "ok" || undefined}><input type="radio" name={`${name}-${axis}`} value={v.value} aria-label={v.state === "ok" ? v.value : `${v.value}, ${v.state === "soldOut" ? p.t.soldOut : p.t.notMade}`} checked={current[axis] === v.value} disabled={v.state !== "ok"} onChange={() => p.pick(at, axis, v.value)} /><i style={{ background: dotOf(v.value) }} /></label>)}</div>
          </fieldset>
        );
        const withPhotos = !compact && values.length > 1 && values.every((v) => v.photo !== null) && new Set(values.map((v) => v.photo)).size > 1;
        const withPrices = !compact && values.some((v) => v.price !== null);
        return (
          <fieldset key={axis} className={compact ? "" : "mt-5"}>
            <legend className={cn("text-sm", compact ? "sr-only" : "mb-2")}>{title}{p.shop.language === "fr" ? "\u00a0" : ""}: <strong className="font-semibold">{current[axis]}</strong></legend>
            <div className={cn(withPhotos || withPrices ? "grid grid-cols-3 gap-2.5" : "flex flex-wrap gap-2")}>
              {/* In the line of one piece, only what can be chosen: the sold-out ones are already shown above. */}
              {values.filter((v) => !compact || v.state === "ok" || v.value === current[axis]).map((v) => {
                const off = v.state !== "ok";
                const reason = v.state === "soldOut" ? p.t.soldOut : p.t.notMade;
                const dot = axis === "color" && !withPhotos ? dotOf(v.value) : undefined;
                return (
                  <label key={v.value} className={cn("t-choice", withPhotos || withPrices ? "flex-col rounded-2xl px-2 py-2" : "t-pill gap-2 rounded-full px-5", compact && "px-4 text-sm")}>
                    <input type="radio" name={`${name}-${axis}`} value={v.value} checked={current[axis] === v.value} disabled={off} onChange={() => p.pick(at, axis, v.value)} />
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {withPhotos && <img src={mediaUrl(photos[v.photo!]?.s ?? "")} alt="" width={96} height={96} className={cn("mb-1.5 aspect-square w-full rounded-xl object-cover", off && "opacity-50")} />}
                    {dot && <span aria-hidden className="size-5 rounded-full border border-black/20" style={{ background: dot }} />}
                    <span className={cn(off && "line-through")}>{v.value}</span>
                    {off ? <span className="text-xs no-underline">{withPhotos || withPrices ? reason : ` · ${reason}`}</span> : withPrices && v.price !== null && <span className="text-sm">{bare(v.price, p.shop.currency, p.shop.language)}</span>}
                  </label>
                );
              })}
            </div>
          </fieldset>
        );
      })}
    </>
  );
}

export function VariantPicker({ p, dots, skip }: { p: Pieces; dots?: boolean; skip?: Axis }) {
  if (!p.variants.length) return null;
  return <Options p={p} at="all" dots={dots} skip={skip} />;
}

/** One line for each piece, with its own colour and options. */
export function PieceList({ p }: { p: Pieces }) {
  const { t, names, shop } = p;
  return (
    <ul className="t-card mt-1 divide-y divide-[var(--line)] px-4">
      {p.pieces.map((c, i) => <li key={i} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-2.5"><p className="text-sm">{t.nth(i + 1, names.one)}{shop.language === "fr" ? "\u00a0" : ""}: <strong className="font-semibold">{[c.color, c.size, c.model].filter(Boolean).join(" / ")}</strong></p><Options p={p} at={i} compact /></li>)}
    </ul>
  );
}

/** 1, 2, 3… with what each costs. Without an offer, a simple count. */
export function QuantityPicker({ p, title, apart }: { p: Pieces; title?: string; /** Each piece shows its own choice at once, without asking for it. */ apart?: boolean }) {
  const name = React.useId();
  const { t, offers, count, shop, names } = p;
  const short = (n: number) => p.stock !== null && n > p.stock;
  const heading = title ?? t.howMany(names.many);
  return (
    <div className="mt-5">
      {offers.length > 0 ? (
        <fieldset>
          <legend className={title ? "mb-5 text-xl font-semibold tracking-tight" : "mb-4 text-sm"}>{heading}</legend>
          <div className={cn("grid gap-2.5", offers.length === 1 ? "grid-cols-2" : "grid-cols-3")}>
            {[1, ...offers.map((o) => o.quantity)].map((n) => {
              const o = p.known(n);
              return (
                <label key={n} className="t-choice min-h-20 flex-col rounded-2xl px-1 pb-2 pt-3">
                  <input type="radio" name={name} checked={count === n} disabled={short(n)} onChange={() => p.setCount(n)} />
                  {o.saved > 0 && !short(n) && <span className="t-tag absolute -top-3">{t.less(bare(o.saved, shop.currency, shop.language))}</span>}
                  <span className="text-sm font-medium">{n} {n > 1 ? names.many : names.one}</span>
                  <span className="text-xl font-semibold tracking-tight">{short(n) ? <span className="text-sm">{t.soldOut}</span> : bare(o.total, shop.currency, shop.language)}</span>
                </label>
              );
            })}
          </div>
        </fieldset>
      ) : (
        <div className="flex items-center justify-between gap-4"><span className="text-sm">{heading}</span><Count value={count} max={Math.min(10, p.stock ?? 10)} onChange={p.setCount} language={shop.language} name={p.product.name} /></div>
      )}
      {p.stock !== null && p.stock > 0 && p.stock <= 5 && <p className="mt-3 text-sm font-medium">{t.left(p.stock)}</p>}
      {count > 1 && p.variants.length > 1 && (
        <div className="mt-4">
          {apart ? <p className="mb-2 text-sm">{t.each}</p> : <button type="button" aria-expanded={p.split} onClick={() => p.setSplit(!p.split)} className="t-link min-h-11 text-sm font-medium">{p.split ? t.same : t.each}</button>}
          {(apart || p.split) && (
            <PieceList p={p} />
          )}
        </div>
      )}
    </div>
  );
}

export function Count({ value, max = 10, min = 1, onChange, language, name }: { value: number; max?: number; min?: number; onChange: (n: number) => void; language: PageLanguage; name: string }) {
  const t = themeLabels[language];
  const step = "grid size-11 place-items-center rounded-full text-xl leading-none hover:bg-white disabled:opacity-35";
  return (
    <span role="group" aria-label={name} className="inline-flex items-center rounded-full border border-[var(--line)] bg-[var(--t-card)]">
      <button type="button" aria-label={`${t.fewer}: ${name}`} disabled={value <= min} onClick={() => onChange(value - 1)} className={step}>−</button>
      <output aria-live="polite" className="w-7 text-center font-semibold tabular-nums">{value}</output>
      <button type="button" aria-label={`${t.more}: ${name}`} disabled={value >= max} onClick={() => onChange(value + 1)} className={step}>+</button>
    </span>
  );
}

export function Trust({ language }: { language: PageLanguage }) {
  const icons = [Phone, Truck, Banknote];
  return <ul className="mt-7 grid grid-cols-3 gap-2 text-center text-sm">{themeLabels[language].trust.map((text, i) => { const Icon = icons[i]; return <li key={text} className="flex flex-col items-center gap-1.5 text-balance"><Icon className="size-5" aria-hidden />{text}</li>; })}</ul>;
}

/** What is chosen and its total, always in reach. */
export function BarText({ p }: { p: Pieces }) {
  return (
    <p className="min-w-0 leading-tight" aria-live="polite">
      <span className="block truncate text-sm">{p.count} {p.count > 1 ? p.names.many : p.names.one}</span>
      <span className={cn("block whitespace-nowrap text-xl font-semibold tracking-tight", !p.settled && "opacity-50")}>{p.total === null ? "…" : formatPrice(p.total, p.shop.currency, p.shop.language)}</span>
    </p>
  );
}
