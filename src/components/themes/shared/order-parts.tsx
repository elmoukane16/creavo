"use client";

import * as React from "react";
import { Check } from "lucide-react";
import { callingCode } from "@/lib/crm/phone";
import { themeLabels } from "@/lib/shop/labels-theme";
import { mediaUrl } from "@/lib/shop/links";
import { wordsOf, type Voice } from "@/lib/landing/words";
import { formatPrice } from "@/lib/storefront/price";
import { labels } from "@/lib/storefront/labels";
import { browserClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import type { ShopBasics } from "./pieces";
import type { Extra, ExtraChoice, Place } from "./use-quote";
import { keepPlaced, type Order, type Placed, type Values } from "./use-order";

export function OrderFields({ order, place }: { order: Order; /** Name of the single "city and address" field of a landing page. */ place?: string }) {
  const { shop } = order;
  const f = labels[shop.language];
  const id = React.useId();
  const code = callingCode(shop.country ?? "");
  const field = (name: keyof Values, label: string, props: React.InputHTMLAttributes<HTMLInputElement>) => (
    <div className="t-field"><input id={`${id}-${name}`} name={name} placeholder=" " required value={order.values[name]} onChange={(e) => order.setValue(name, e.target.value)} {...props} /><label htmlFor={`${id}-${name}`}>{label}</label></div>
  );
  return (
    <div className="space-y-3">
      {field("name", f.name, { autoComplete: "name", minLength: 2, maxLength: 120 })}
      {field("phone", code ? `${f.phone} (${code})` : f.phone, { type: "tel", autoComplete: "tel", minLength: 6, maxLength: 30 })}
      {place ? field("place", place, { autoComplete: "street-address", minLength: 3, maxLength: 300, enterKeyHint: "send" }) : <>{field("city", f.city, { autoComplete: "address-level2", minLength: 2, maxLength: 80 })}
      {field("address", f.address, { autoComplete: "street-address", minLength: 3, maxLength: 300 })}</>}
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] size-px" />
    </div>
  );
}

function Choices({ extra, value, onChange }: { extra: Extra; value: string; onChange: (id: string) => void }) {
  const name = React.useId();
  if (extra.choices.length < 2) return null;
  return <div role="radiogroup" aria-label={extra.name} className="flex flex-wrap gap-2">{extra.choices.map((c) => <label key={c.id} className="t-choice rounded-full px-4 text-sm"><input type="radio" name={name} checked={value === c.id} disabled={c.soldOut} onChange={() => onChange(c.id)} /><span className={cn(c.soldOut && "line-through")}>{c.label}</span></label>)}</div>;
}
const firstOpen = (e: Extra): ExtraChoice => e.choices.find((c) => !c.soldOut) ?? e.choices[0];

/** One more product at a lower price, inside the form. Never ticked beforehand. */
export function AddOn({ order }: { order: Order }) {
  const { quote, extra, setExtra, t, shop } = order;
  const offer = quote?.addon;
  const [pick, setPick] = React.useState("");
  if (!offer) return null;
  const choice = offer.choices.find((c) => c.id === (extra?.id ?? pick) && !c.soldOut) ?? firstOpen(offer);
  const price = (n: number) => (n === 0 ? t.free : formatPrice(n, shop.currency, shop.language));
  return (
    <div className="t-card p-3" style={{ background: "var(--t-chosen)" }}>
      <label className="flex cursor-pointer items-center gap-3">
        <input type="checkbox" checked={!!extra} onChange={(e) => setExtra(e.target.checked ? { id: choice.id, host: offer.host } : null)} className="peer sr-only" />
        <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-lg border-2 border-[var(--ink)] bg-white text-transparent peer-checked:bg-[var(--ink)] peer-checked:text-white peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2"><Check className="size-5" /></span>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={mediaUrl(choice.image || offer.image)} alt="" width={64} height={64} className="size-16 shrink-0 rounded-xl object-cover" />
        <span className="min-w-0"><span className="block font-semibold">{t.addThis(offer.name)}</span><span className="block text-sm">{choice.price < choice.normal ? t.insteadOf(price(choice.price), price(choice.normal)) : price(choice.price)}</span></span>
      </label>
      {extra && offer.choices.length > 1 && <div className="mt-3"><Choices extra={offer} value={extra.id} onChange={(id) => { setPick(id); setExtra({ id, host: offer.host }); }} /></div>}
    </div>
  );
}

/** Every line, the exact amount saved, and the delivery as the seller set it. */
export function Totals({ order, one, many }: { order: Order; one?: string; many?: string }) {
  const { quote: q, t, shop } = order;
  if (!q) return null;
  const price = (n: number) => formatPrice(n, shop.currency, shop.language);
  const row = "flex items-baseline justify-between gap-4";
  return (
    <dl className={cn("t-card space-y-2 p-4", !order.current && "opacity-60")}>
      {q.lines.map((l) => <div key={l.id} className={row}><dt className="min-w-0 text-sm">{one && l.offer !== "addon" ? `${l.quantity} ${l.quantity > 1 ? many : one}` : `${l.quantity > 1 ? `${l.quantity} × ` : ""}${l.name}`}{l.label && <span className="text-muted">, {l.label}</span>}</dt><dd className="whitespace-nowrap font-semibold">{l.total === 0 ? t.free : price(l.total)}</dd></div>)}
      {q.saved > 0 && <div className={cn(row, "text-sm")}><dt>{t.youSave}</dt><dd className="whitespace-nowrap font-medium">{price(q.saved)}</dd></div>}
      <div className={row}><dt className="text-sm">{t.delivery}</dt><dd className="font-semibold">{q.delivery === null ? t.deliveryAsk : q.delivery === 0 ? t.deliveryFree : price(q.delivery)}</dd></div>
      {one && <div className={cn(row, "border-t border-[var(--line)] pt-2 font-semibold")}><dt>{q.delivery === null ? t.beforeDelivery : t.atDoor}</dt><dd className="whitespace-nowrap text-xl tracking-tight">{price(q.total)}</dd></div>}
    </dl>
  );
}

export function OrderTotal({ order }: { order: Order }) {
  const { quote: q, t, shop } = order;
  return (
    <p className="min-w-0 leading-tight" aria-live="polite">
      <span className="block text-sm">{q?.delivery === null ? t.beforeDelivery : t.atDoor}</span>
      <span className={cn("block whitespace-nowrap text-xl font-semibold tracking-tight", !order.current && "opacity-50")}>{q ? formatPrice(q.total, shop.currency, shop.language) : "…"}</span>
    </p>
  );
}

export function OrderMessages({ order }: { order: Order }) {
  const box = "rounded-2xl bg-white px-4 py-3 text-sm font-medium";
  return (
    <div className="space-y-3 empty:hidden">
      {order.notice && <p role="status" className={box}>{order.notice}</p>}
      {order.failed && <p role="alert" className={cn(box, "flex flex-wrap items-center justify-between gap-3 text-danger")}>{order.t.tried} <button type="button" onClick={() => void order.ask()} className="t-link min-h-11">{order.t.retry}</button></p>}
      {order.error && <p role="alert" className={cn(box, "text-danger")}>{order.error}</p>}
    </div>
  );
}

/** The order is safe first; then, once, the one offer set for it. "No" is as easy to reach as "yes". */
export function ThankYou({ shop, place, placed, voice = { we: true }, children }: { shop: ShopBasics; place: Place; placed: Placed; /** The landing page's own voice. A shop says "on". */ voice?: Voice; children?: React.ReactNode }) {
  const t = themeLabels[shop.language], f = labels[shop.language], w = wordsOf(shop.language, voice);
  const [offer, setOffer] = React.useState<(Extra & { orderTotal: number }) | null>(null);
  const [pick, setPick] = React.useState("");
  const [total, setTotal] = React.useState(placed.total);
  const [added, setAdded] = React.useState(false);
  const [message, setMessage] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const lock = React.useRef(false);
  const top = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => { top.current?.focus({ preventScroll: true }); window.scrollTo({ top: 0 }); }, []);
  const load = React.useCallback(async () => {
    const { data } = await browserClient().rpc("public_after_offer", { p_slug: place.shop, p_order: placed.id });
    const found = data as (Extra & { orderTotal: number }) | null;
    setOffer(found);
    if (found) setTotal(Number(found.orderTotal));
  }, [place.shop, placed.id]);
  React.useEffect(() => { void load(); }, [load]);

  const choice = offer && (offer.choices.find((c) => c.id === pick && !c.soldOut) ?? firstOpen(offer));
  const price = (n: number) => formatPrice(n, placed.currency, shop.language);
  async function answer(yes: boolean) {
    if (lock.current || !choice) return;
    lock.current = true; setBusy(true); setMessage("");
    try {
      const { data, error } = await browserClient().rpc("answer_after_offer", { p_slug: place.shop, p_order: placed.id, p_id: yes ? choice.id : null, p_price: yes ? choice.price : null });
      const r = data as { added?: boolean; total?: number; error?: string } | null;
      if (error || !r) setMessage(f.errors.other);
      else if (r.error === "price_changed") { await load(); setMessage(t.changed); }
      else if (r.error) { setOffer(null); setMessage(t.offerGone); }
      else { setOffer(null); setAdded(!!r.added); setTotal(Number(r.total)); keepPlaced(place, { ...placed, total: Number(r.total) }); }
    } catch { setMessage(f.errors.other); } finally { lock.current = false; setBusy(false); }
  }
  return (
    <div className="mx-auto w-full max-w-lg px-4 pb-10 pt-8">
      <div ref={top} tabIndex={-1} role="status" className="text-center outline-none">
        <span className="mx-auto grid size-16 place-items-center rounded-full bg-[var(--ink)] text-white"><Check className="size-8" strokeWidth={3} aria-hidden /></span>
        <h1 className="mt-5 text-3xl font-semibold tracking-tight">{w.placed}</h1>
        <p className="mt-2">{w.placedCall}</p>
        <p className="mt-3 text-sm">{t.reference}{shop.language === "fr" ? "\u00a0" : ""}: <strong>{placed.reference}</strong></p>
        {added && <p className="mt-3 font-semibold">{t.inParcel}</p>}
        {!offer && <p className="mt-1">{t.atDoor}{shop.language === "fr" ? "\u00a0" : ""}: <strong>{price(total)}</strong></p>}
      </div>
      {message && <p role="alert" className="mt-5 rounded-2xl bg-white px-4 py-3 text-sm font-medium">{message}</p>}
      {offer && choice && (
        <section aria-labelledby="after-title" className="mt-8 rounded-3xl bg-white/90 p-5">
          <h2 id="after-title" className="text-2xl font-semibold tracking-tight">{w.withExtra(offer.name)}</h2>
          <p className="mt-1 text-sm">{w.sameParcel(offer.name)}</p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={mediaUrl((choice.image || offer.image).replace(/-s\.(\w+)$/, "-l.$1"))} alt={offer.name} width={640} height={480} className="mt-4 aspect-[4/3] w-full rounded-2xl object-cover" />
          <div className="mt-4 flex items-end justify-between gap-4">
            <p className="text-lg font-semibold">{offer.name}</p>
            <p className="text-right leading-tight">{choice.price < choice.normal && <s className="block text-sm text-muted">{price(choice.normal)}</s>}<span className="whitespace-nowrap text-2xl font-semibold tracking-tight">{choice.price === 0 ? t.free : price(choice.price)}</span></p>
          </div>
          <div className="mt-3"><Choices extra={offer} value={choice.id} onChange={setPick} /></div>
          <p className="mt-4 flex justify-between gap-4"><span>{t.newTotal}</span><strong className="whitespace-nowrap">{price(total + choice.price)}</strong></p>
          <button type="button" disabled={busy} onClick={() => void answer(true)} className="t-btn mt-4 w-full">{t.yes}</button>
          <button type="button" disabled={busy} onClick={() => void answer(false)} className="t-link mt-2 min-h-12 w-full font-medium">{t.no}</button>
        </section>
      )}
      {!offer && children}
    </div>
  );
}
