"use client";

import * as React from "react";
import Link from "next/link";
import { ShoppingBag, X } from "lucide-react";
import { useCart } from "@/components/shop/cart-provider";
import type { CartLine } from "@/lib/shop/cart";
import type { Line } from "@/lib/shop/choices";
import { shopLabels } from "@/lib/shop/labels";
import { themeLabels } from "@/lib/shop/labels-theme";
import { mediaUrl } from "@/lib/shop/links";
import { formatPrice } from "@/lib/storefront/price";
import { cn } from "@/lib/utils";
import { AddOn, OrderFields, OrderMessages, OrderTotal, ThankYou, Totals } from "./order-parts";
import { Count, type ShopBasics } from "./pieces";
import { forgetPlaced, useOrder } from "./use-order";
import { useOfferView, type QuoteLine } from "./use-quote";

const toLines = (cart: CartLine[] | null): Line[] | null => cart && cart.map(({ id, quantity, from }) => ({ id, quantity, ...(from && { offer: "also" as const, host: from }) }));

export function Nothing({ icon: Icon, title, text, href, button }: { icon: typeof ShoppingBag; title: string; text?: string; href: string; button: string }) {
  return <div className="px-6 py-16 text-center"><Icon className="mx-auto size-10" aria-hidden /><p className="mt-4 text-lg font-semibold">{title}</p>{text && <p className="mt-1">{text}</p>}<Link href={href} prefetch={false} className="t-btn mt-6">{button}</Link></div>;
}

function Row({ line, shop, children }: { line: QuoteLine; shop: ShopBasics; children?: React.ReactNode }) {
  return (
    <li className="t-card flex items-center gap-3 p-2.5">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={mediaUrl(line.image)} alt="" width={80} height={80} className="size-20 shrink-0 rounded-xl object-cover" />
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3"><p className="min-w-0 font-semibold leading-snug">{!children && line.quantity > 1 && `${line.quantity} × `}{line.name}{line.label && <span className="block text-sm font-normal">{line.label}</span>}</p><p className="whitespace-nowrap text-right font-semibold">{formatPrice(line.total, shop.currency, shop.language)}</p></div>
        {children}
      </div>
    </li>
  );
}

export function ThemeCart({ shop }: { shop: ShopBasics }) {
  const t = themeLabels[shop.language], s = shopLabels[shop.language];
  const cart = useCart();
  const order = useOrder({ shop, place: { shop: shop.slug }, main: toLines(cart.lines), token: "", onGone: cart.drop });
  const { quote } = order;
  if (cart.lines?.length === 0) return <div data-plain><OrderMessages order={order} /><Nothing icon={ShoppingBag} title={s.empty} href={`/s/${shop.slug}/products`} button={s.shopNow} /></div>;
  return (
    <div data-plain>
      <div className="mx-auto w-full max-w-xl px-4 pt-5">
        <h1 className="mb-4 text-center text-2xl font-semibold tracking-tight">{t.cart}</h1>
        <OrderMessages order={order} />
        {!cart.kept && <p className="mb-3 rounded-2xl bg-white px-4 py-3 text-sm">{s.notSaved}</p>}
        {!quote && !order.failed && <p role="status" className="py-10 text-center">{s.loading}</p>}
        {quote && <><ul className={cn("my-4 space-y-3", !order.current && "opacity-60")}>{quote.lines.map((l) => (
          <Row key={l.id} line={l} shop={shop}><div className="mt-2 flex items-center justify-between"><Count value={cart.lines?.find((x) => x.id === l.id)?.quantity ?? l.quantity} max={Math.min(10, l.stock ?? 10)} onChange={(n) => cart.change(l.id, n)} language={shop.language} name={l.fullName} /><button type="button" aria-label={`${t.remove}: ${l.fullName}`} onClick={() => cart.change(l.id, 0)} className="grid size-11 place-items-center rounded-full hover:bg-white"><X className="size-4" /></button></div></Row>))}</ul>
          <Totals order={order} /></>}
      </div>
      <div className="t-bar mt-8"><div><OrderTotal order={order} /><Link href={`/s/${shop.slug}/checkout`} prefetch={false} onClick={() => forgetPlaced({ shop: shop.slug })} className="t-btn">{t.order}</Link></div></div>
    </div>
  );
}

export function ThemeCheckout({ shop, token }: { shop: ShopBasics; token: string }) {
  const t = themeLabels[shop.language], s = shopLabels[shop.language];
  const cart = useCart();
  const place = React.useMemo(() => ({ shop: shop.slug }), [shop.slug]);
  const order = useOrder({ shop, place, main: toLines(cart.lines), token, onGone: cart.drop, onPlaced: cart.clear });
  const { quote, sending } = order;
  const formId = React.useId();
  useOfferView(shop.slug, quote?.also?.[0]?.host, "also", !!quote?.also?.length);

  if (order.placed && !cart.lines?.length) return <ThankYou shop={shop} place={place} placed={order.placed}><p className="mt-7 text-center"><Link href={`/s/${shop.slug}`} prefetch={false} className="t-btn-dark">{t.keepShopping}</Link></p></ThankYou>;
  if (cart.lines?.length === 0) return <div data-plain><div className="mx-auto max-w-xl px-4 pt-4"><OrderMessages order={order} /></div><Nothing icon={ShoppingBag} title={s.empty} href={`/s/${shop.slug}/products`} button={s.shopNow} /></div>;
  return (
    <div data-plain>
      <h1 className="pt-5 text-center text-xl font-semibold tracking-tight @3xl:text-3xl">{t.yourOrder}</h1>
      <form id={formId} method="post" onSubmit={(e) => { e.preventDefault(); void order.submit(e.currentTarget); }} className="mx-auto w-full max-w-xl px-4 pt-4 @3xl:max-w-5xl">
        <OrderMessages order={order} />
        {!quote ? !order.failed && <p role="status" className="py-10 text-center">{s.loading}</p> : (
          <div className="@3xl:grid @3xl:grid-cols-2 @3xl:gap-10">
            <div>
              <ul className={cn("space-y-3", !order.current && "opacity-60")}>{quote.lines.filter((l) => l.offer !== "addon").map((l) => <Row key={l.id} line={l} shop={shop} />)}</ul>
              <Link href={`/s/${shop.slug}/cart`} prefetch={false} className="t-link inline-flex min-h-11 items-center text-sm">{s.backToCart}</Link>
              <h2 className="mb-3 mt-3 text-lg font-semibold">{t.where}</h2>
              <OrderFields order={order} />
            </div>
            <div className="mt-4 space-y-4 @3xl:mt-0">
              <AddOn order={order} />
              {!!quote.also?.length && (
                <section><h2 className="mb-3 text-lg font-semibold">{t.also}</h2><ul className="space-y-2.5">{quote.also.map((p) => (
                  <li key={p.id} className="t-card flex items-center gap-3 p-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={mediaUrl(p.image)} alt="" width={64} height={64} loading="lazy" className="size-16 rounded-xl object-cover" />
                    <p className="min-w-0 flex-1"><span className="block font-semibold leading-snug">{p.name}</span><span className="text-sm">{p.options && `${s.from} `}{formatPrice(p.price, shop.currency, shop.language)}</span></p>
                    {p.options ? <Link href={`/s/${shop.slug}/products/${p.slug}`} prefetch={false} aria-label={t.choose(p.name)} className="grid size-11 place-items-center rounded-full bg-(image:--t-button) text-xl text-[var(--t-on-button)]">+</Link>
                      : <button type="button" aria-label={t.add(p.name)} onClick={() => cart.add(p.id, 1, p.host)} className="grid size-11 place-items-center rounded-full bg-(image:--t-button) text-xl text-[var(--t-on-button)]">+</button>}
                  </li>))}</ul></section>
              )}
              <Totals order={order} />
              <p className="text-center text-sm">{t.payLater}. {t.weCall}</p>
            </div>
          </div>
        )}
      </form>
      <div className="t-bar mt-8"><div><OrderTotal order={order} /><button type="submit" form={formId} disabled={sending || !quote || !order.current} className="t-btn">{sending ? "…" : t.confirm}</button></div></div>
    </div>
  );
}
