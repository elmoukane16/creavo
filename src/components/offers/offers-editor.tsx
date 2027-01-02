"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft, Loader2, Plus, Tag } from "lucide-react";
import { useT } from "@/lib/i18n/use-t";
import { useLanguage } from "@/lib/language";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Label, Select } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { listStores } from "@/lib/commerce/repository";
import type { Store } from "@/lib/commerce/types";
import { marginOf, offerPrice, pricingProblem, repriced, roundings, variantPrice, type ExtraOffer, type Pricing, type Rule, type Tier } from "@/lib/pricing/engine";
import { productRepository, type Product } from "@/lib/products";
import { variantLabel, type Variant } from "@/lib/products/variants";
import { allVariants } from "@/lib/products/variants-repository";
import { entryPrice, type ShopEntry, type Storefront } from "@/lib/shop/builder";
import { syncEntry } from "@/lib/shop/media";
import { getStorefront, listEntries, offerStats, saveEntries, type OfferStat } from "@/lib/shop/repository";
import { formatPrice } from "@/lib/storefront/price";
import { cn } from "@/lib/utils";
import { Margin, PriceInput, RuleCard } from "./rule-card";

interface Loaded { store: Store; shop: Storefront | null; product: Product; others: { product: Product; base: number }[]; entry: ShopEntry; variants: Variant[]; stats: OfferStat[] }
const EXTRAS = [
  { key: "addon", title: "Add-on in the form", text: "One more product at a lower price, shown inside the order form. Its box is never ticked beforehand.", fallback: 20 },
  { key: "after", title: "Offer after the order", text: "Shown once, when the order is already safe. “Yes” adds the product to the same parcel.", fallback: 25 },
] as const;

/** Everything about one product's price in one shop. Nothing here changes another shop, or an order already placed. */
export function OffersEditor({ storeId, productId }: { storeId: string; productId: string }) {
  const tr = useT(), language = useLanguage();
  const [data, setData] = React.useState<Loaded | null | undefined>(undefined);
  const [pricing, setPricing] = React.useState<Pricing>({});
  const [base, setBase] = React.useState(0);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState("");
  const [notice, setNotice] = React.useState("");
  const [asking, setAsking] = React.useState(false);

  React.useEffect(() => {
    let open = true;
    (async () => {
      const [stores, products, entries, variants, shop, stats] = await Promise.all([listStores(), productRepository.list(), listEntries({ storeId }), allVariants(), getStorefront(storeId), offerStats(storeId)]);
      const store = stores.find((s) => s.id === storeId), product = products.find((p) => p.id === productId), entry = entries.find((e) => e.productId === productId);
      if (!open) return;
      if (!store || !product || !entry) return setData(null);
      const others = entries.flatMap((e) => { const p = products.find((x) => x.id === e.productId); const price = p && p.id !== productId ? entryPrice(p, e, store.currency) : null; return p && price !== null ? [{ product: p, base: price }] : []; });
      setData({ store, shop, product, others, entry, variants: variants.get(productId) ?? [], stats: stats.filter((s) => s.productId === productId) });
      setPricing(entry.pricing ?? {});
      setBase(entryPrice(product, entry, store.currency) ?? 0);
    })().catch((e: Error) => { if (open) { setError(e.message); setData(null); } });
    return () => { open = false; };
  }, [storeId, productId]);

  if (data === undefined) return <Skeleton className="h-96" />;
  if (!data) return <Card><EmptyState icon={Tag} title={tr("This product is not in the shop")} description={tr(error) || tr("Add it to the shop first, then set its price and offers.")}><Button asChild variant="outline"><Link href={`/stores/${storeId}/shop`}>{tr("Back to the shop")}</Link></Button></EmptyState></Card>;

  const { store, shop, product, others, entry, variants, stats } = data;
  const currency = store.currency, money = (n: number) => formatPrice(n, currency, language), rounding = pricing.rounding ?? 0;
  const savedBase = entryPrice(product, entry, currency);
  const one = product.optionLabels?.one || tr("piece"), many = product.optionLabels?.many || tr("pieces");
  const change = (patch: Partial<Pricing>) => { setPricing({ ...pricing, ...patch }); setNotice(""); setError(""); };
  const tiers = [...(pricing.quantity?.tiers ?? [])].sort((a, b) => a.quantity - b.quantity);
  const setTiers = (next: Tier[], on = pricing.quantity?.on ?? true) => change({ quantity: { on, tiers: next } });
  const moved = savedBase !== null && base > 0 && base !== savedBase ? repriced(pricing, savedBase, base, currency) : [];
  const dirty = base !== (savedBase ?? 0) || JSON.stringify(pricing) !== JSON.stringify(entry.pricing ?? {});
  const common = { rounding, currency, money, comma: language === "fr" };
  const losing = tiers.filter((t) => pricing.quantity?.on && (marginOf(offerPrice(t, base * t.quantity, base * t.quantity, rounding, currency), t.quantity, pricing)?.left ?? 0) < 0);

  async function save() {
    const problem = base > 0 ? pricingProblem(pricing, base) : "Enter the price in this shop.";
    if (problem) return setError(problem);
    // New prices are shown before they reach buyers.
    if (moved.length && !asking) return setAsking(true);
    setBusy(true); setError(""); setAsking(false);
    try {
      let next: ShopEntry = { ...entry, price: base, priceCurrency: currency, pricing };
      await saveEntries([next]);
      // A product that had no price here may now be on sale, and then buyers need its photos.
      if (shop?.status === "published") next = await syncEntry(next, product, { published: true, currency });
      setData({ ...data!, entry: next });
      setNotice("Saved.");
    } catch (e) { setError(e instanceof Error ? e.message : "Could not save. Try again."); } finally { setBusy(false); }
  }

  const statLine = (kind: OfferStat["kind"]) => {
    const own = stats.filter((s) => s.kind === kind);
    if (!own.length) return null;
    const shown = own[0].shown, taken = own.reduce((n, s) => n + s.accepted, 0);
    return <p className="mt-3 text-sm text-muted">{tr("Seen {a} times, accepted {b} times.", { a: shown, b: taken })} {own.filter((s) => s.currency && s.revenue > 0).map((s) => tr("Added revenue: {x}.", { x: formatPrice(s.revenue, s.currency!, language) })).join(" ")}</p>;
  };
  const head = (title: string, text: string, on: boolean, toggle: (on: boolean) => void, disabled = false) => <div className="flex items-start justify-between gap-4"><div><h2 className="font-semibold">{tr(title)}</h2><p className="mt-1 text-sm text-muted">{tr(text)}</p></div><Switch checked={on} disabled={disabled} aria-label={tr(title)} onChange={(e) => toggle(e.target.checked)} /></div>;

  return (
    <div className="mx-auto max-w-3xl pb-24">
      <div className="sticky top-0 z-20 -mx-2 mb-4 flex items-center gap-3 bg-paper/95 px-2 py-3">
        <Link href={`/stores/${storeId}/shop`} aria-label={tr("Back to the shop")} className="grid size-11 shrink-0 place-items-center rounded-full border border-line"><ArrowLeft className="size-5" /></Link>
        <div className="min-w-0 flex-1"><h1 className="truncate text-lg font-semibold">{tr("Price and offers")}</h1><p className="truncate text-sm text-muted">{product.name}{savedBase !== null && `, ${money(savedBase)}`} · {store.name}</p></div>
        <Button disabled={busy || !dirty} onClick={() => void save()}>{busy && <Loader2 className="animate-spin" />}{tr("Save")}</Button>
      </div>
      <div role="status">{notice && !dirty && <p className="mb-4 rounded-field bg-cream p-3 text-sm">{tr(notice)}</p>}</div>
      {error && <p role="alert" className="mb-4 rounded-field bg-danger-soft p-3 text-sm text-danger">{tr(error)}</p>}
      {asking && (
        <Card className="mb-4 border-accent p-5">
          <h2 className="font-semibold">{tr("New prices your buyers will see")}</h2>
          <ul className="mt-3 space-y-1.5 text-sm">{moved.map((m) => { const v = variants.find((x) => x.id === m.key); return <li key={m.kind + m.key} className="flex justify-between gap-4"><span>{m.kind === "quantity" ? `${m.key} ${many}` : v ? variantLabel(v) : ""}</span><span className="tabular-nums"><s className="text-muted">{money(m.before)}</s> <strong>{money(m.after)}</strong></span></li>; })}</ul>
          <p className="mt-3 text-sm text-muted">{tr("Manual prices do not move, and orders already placed never change.")}</p>
          <div className="mt-4 flex flex-wrap gap-2"><Button disabled={busy} onClick={() => void save()}>{tr("Save these prices")}</Button><Button variant="outline" onClick={() => setAsking(false)}>{tr("Go back")}</Button></div>
        </Card>
      )}
      {shop && !shop.theme && <p className="mb-4 rounded-field bg-cream p-3 text-sm">{tr("Offers show in a shop with a theme and on the new landing pages. This shop still uses the earlier design.")}</p>}

      <div className="space-y-4">
        <Card className="space-y-4 p-4 sm:p-5">
          <div className="flex items-center justify-between gap-4"><Label htmlFor="base" className="mb-0">{tr("Price in this shop ({currency})", { currency })}</Label><PriceInput id="base" value={base} onChange={(n) => { setBase(n); setNotice(""); setAsking(false); }} /></div>
          {savedBase === null && <p className="text-sm text-danger">{tr("This product is priced in {a}. Type its price in {b}: nothing is converted, and it is not on sale until then.", { a: product.currency, b: currency })}</p>}
          {product.currency === currency && savedBase !== null && product.price !== savedBase && <p className="text-sm text-muted">{tr("On the product’s own page the price is {x}.", { x: money(product.price) })} <button type="button" className="underline underline-offset-2" onClick={() => setBase(product.price)}>{tr("Use it here")}</button></p>}
          <div className="border-t border-line pt-4">
            <p id="round" className="flex items-baseline justify-between gap-4 text-sm font-medium">{tr("Round the price")}<span className="font-normal text-muted">{rounding ? tr("To the nearest {x}", { x: money(rounding) }) : tr("No rounding")}</span></p>
            <div role="radiogroup" aria-labelledby="round" className="mt-2 grid grid-cols-4 gap-2">{roundings(currency).map((r) => <button key={r} type="button" role="radio" aria-checked={rounding === r} onClick={() => change({ rounding: r })} className={cn("min-h-11 rounded-field font-medium", rounding === r ? "bg-accent text-on-accent" : "bg-field")}>{r ? r.toLocaleString(language === "fr" ? "fr-FR" : "en-US") : tr("Without")}</button>)}</div>
          </div>
          <div className="grid gap-3 border-t border-line pt-4 sm:grid-cols-2">
            <div className="flex items-center justify-between gap-3"><Label htmlFor="cost" className="mb-0">{tr("One piece costs you")}</Label><PriceInput id="cost" value={pricing.cost} placeholder={tr("Optional")} onChange={(n) => change({ cost: n })} /></div>
            <div className="flex items-center justify-between gap-3"><Label htmlFor="other" className="mb-0">{tr("Delivery and ads, per order")}</Label><PriceInput id="other" value={pricing.other} placeholder={tr("Optional")} onChange={(n) => change({ other: n })} /></div>
            <p className="text-xs text-muted sm:col-span-2">{tr("Only you see these two. They show what each offer leaves you.")}</p>
          </div>
        </Card>

        {variants.length > 0 && (
          <Card className="p-4 sm:p-5">
            <h2 className="font-semibold">{tr("Price of each variant")}</h2>
            <p className="mt-1 text-sm text-muted">{tr("Without a setting, a variant costs the same as the product.")}</p>
            <ul className="mt-4 space-y-3">
              {variants.map((v) => {
                const rule = pricing.variants?.[v.id];
                const set = (r?: Rule) => { const next = { ...pricing.variants }; if (r) next[v.id] = r; else delete next[v.id]; change({ variants: next }); };
                const now = variantPrice(pricing, v.id, product.currency === currency ? v.price : null, base, currency);
                return rule ? <RuleCard key={v.id} {...common} signed title={variantLabel(v)} normal={base} rule={rule} onChange={set} onRemove={() => set()} />
                  : <li key={v.id} className="flex items-center justify-between gap-3 rounded-card border border-line bg-surface p-4"><span className="font-semibold">{variantLabel(v)}</span><span className="flex items-center gap-3 text-sm">{money(now)}<Button type="button" size="sm" variant="outline" aria-label={tr("Change the price of {x}", { x: variantLabel(v) })} onClick={() => set(now === base ? { mode: "percent", percent: 10 } : { mode: "manual", price: now })}>{tr("Change")}</Button></span></li>;
              })}
            </ul>
          </Card>
        )}

        <Card className="p-4 sm:p-5">
          {head("Offers on quantity", "The reduction counts on the normal price of all the pieces.", !!pricing.quantity?.on, (on) => setTiers(on && !tiers.length ? [{ quantity: 2, mode: "percent", percent: 10 }] : tiers, on))}
          {pricing.quantity?.on && (
            <>
              <ul className="mt-4 space-y-3">
                {tiers.map((t) => <RuleCard key={t.quantity} {...common} title={`${t.quantity} ${many}`} normal={base * t.quantity} rule={t} onChange={(r) => setTiers(tiers.map((x) => (x.quantity === t.quantity ? { ...r, quantity: t.quantity } : x)))} onRemove={() => setTiers(tiers.filter((x) => x.quantity !== t.quantity))} />)}
              </ul>
              {tiers.length < 6 && <button type="button" onClick={() => { const used = tiers.map((t) => t.quantity); const quantity = [2, 3, 4, 5, 6, 7, 8, 9, 10].find((n) => n > Math.max(1, ...used)) ?? [2, 3, 4, 5, 6, 7, 8, 9, 10].find((n) => !used.includes(n))!; const last = tiers.at(-1); setTiers([...tiers, { quantity, mode: "percent", percent: last?.mode === "percent" ? Math.min(95, last.percent + 5) : 15 }]); }} className="mt-3 flex min-h-14 w-full items-center justify-center gap-2 rounded-card border border-dashed border-accent text-sm font-medium text-accent-ink"><Plus className="size-4" /> {tr("Add an offer")}</button>}
              {losing.length > 0 && <p role="alert" className="mt-3 rounded-field bg-danger-soft p-3 text-sm text-danger">{tr("You lose money on: {x}.", { x: losing.map((t) => `${t.quantity} ${many}`).join(", ") })}</p>}
            </>
          )}
          {statLine("quantity")}
        </Card>
        {base > 0 && !!pricing.cost && <div className="grid gap-3 sm:grid-cols-2"><Margin title={`1 ${one}`} paid={base} pieces={1} pricing={pricing} money={money} />{pricing.quantity?.on && tiers.map((t) => <Margin key={t.quantity} title={`${t.quantity} ${many}`} paid={offerPrice(t, base * t.quantity, base * t.quantity, rounding, currency)} pieces={t.quantity} pricing={pricing} money={money} />)}</div>}

        {EXTRAS.map(({ key, title, text, fallback }) => {
          const extra = pricing[key], target = others.find((o) => o.product.id === extra?.product);
          const set = (e: ExtraOffer) => change({ [key]: e });
          return (
            <Card key={key} className="p-4 sm:p-5">
              {head(title, text, !!extra?.on, (on) => { if (extra) set({ ...extra, on }); else if (others[0]) set({ on, product: others[0].product.id, mode: "percent", percent: fallback }); }, !others.length)}
              {!others.length && <p className="mt-3 text-sm text-muted">{tr("Add a second product to the shop to use this.")}</p>}
              {extra?.on && (
                <div className="mt-4 space-y-3">
                  <Select aria-label={tr("Product offered")} value={target ? extra.product : ""} onChange={(e) => set({ ...extra, product: e.target.value })}>{!target && <option value="" disabled>{tr("Choose a product")}</option>}{others.map((o) => <option key={o.product.id} value={o.product.id}>{o.product.name} · {money(o.base)}</option>)}</Select>
                  {target && <ul><RuleCard {...common} free title={target.product.name} normal={target.base} rule={extra} onChange={(r) => set({ ...r, on: extra.on, product: extra.product } as ExtraOffer)} /></ul>}
                </div>
              )}
              {statLine(key)}
            </Card>
          );
        })}

        <Card className="p-4 sm:p-5">
          {head("You may also like", "2 to 4 products of your choice, at their normal price.", !!pricing.also?.on, (on) => change({ also: { on, products: pricing.also?.products ?? others.slice(0, 2).map((o) => o.product.id) } }), !others.length)}
          {pricing.also?.on && <ul className="mt-4 grid gap-2 sm:grid-cols-2">{others.map((o) => { const list = pricing.also!.products, on = list.includes(o.product.id); return <li key={o.product.id}><label className={cn("flex min-h-12 items-center gap-3 rounded-field border px-3 text-sm", on ? "border-accent" : "border-line")}><input type="checkbox" checked={on} disabled={!on && list.length >= 4} onChange={() => change({ also: { on: true, products: on ? list.filter((x) => x !== o.product.id) : [...list, o.product.id] } })} className="size-4 accent-[var(--color-accent)]" /><span className="min-w-0 flex-1 truncate">{o.product.name}</span><span className="text-muted">{money(o.base)}</span></label></li>; })}</ul>}
          {statLine("also")}
        </Card>
      </div>
    </div>
  );
}
