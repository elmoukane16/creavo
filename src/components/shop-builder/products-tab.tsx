"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowDown, ArrowUp, Plus, Tag, X } from "lucide-react";
import { useT } from "@/lib/i18n/use-t";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import type { Product } from "@/lib/products/types";
import { entryPrice, hiddenReason, type ShopEntry } from "@/lib/shop/builder";
import type { LandingPage } from "@/lib/storefront/types";
import { formatCurrency } from "@/lib/utils";

export function ProductsTab({ products, entries, pages, currency, busy, onAdd, onChange, onMove, onRemove }: {
  products: Product[]; entries: ShopEntry[]; pages: LandingPage[]; currency: string; busy: boolean;
  onAdd: (p: Product) => void; onChange: (e: ShopEntry, patch: Partial<ShopEntry>) => void; onMove: (index: number, by: -1 | 1) => void; onRemove: (e: ShopEntry) => void;
}) {
  const tr = useT();
  const [chosen, setChosen] = React.useState("");
  const rest = products.filter((p) => !entries.some((e) => e.productId === p.id));
  const pick = rest.find((p) => p.id === chosen) ?? rest[0];
  return (
    <div className="space-y-4">
      <Card className="p-5">
        <h2 className="mb-3 text-sm font-semibold">{tr("Add a product")}</h2>
        {rest.length === 0 ? <p className="text-sm text-muted">{products.length ? tr("Every product is already in this shop.") : tr("You have no products yet.")} <Link href="/products/new" className="underline underline-offset-2">{tr("Add product")}</Link></p> : (
          <div className="flex flex-col gap-3 sm:flex-row">
            <Select aria-label={tr("Product to add")} value={pick?.id ?? ""} onChange={(e) => setChosen(e.target.value)}>{rest.map((p) => <option key={p.id} value={p.id}>{p.name} · {formatCurrency(p.price, p.currency)}</option>)}</Select>
            <Button type="button" disabled={busy || !pick} onClick={() => pick && onAdd(pick)}><Plus /> {tr("Add")}</Button>
          </div>
        )}
      </Card>

      {entries.length > 0 && (
        <ul className="space-y-3">
          {entries.map((e, i) => {
            const p = products.find((x) => x.id === e.productId);
            if (!p) return null;
            const why = hiddenReason(p, e, currency);
            const offers = pages.filter((l) => l.productId === p.id && l.status === "published" && l.currency === p.currency && l.price !== p.price);
            return (
              <li key={e.productId}><Card className="p-4">
                <div className="flex items-start gap-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {p.images[0]?.url ? <img src={p.images[0].url} alt="" className="size-14 shrink-0 rounded-field object-cover" /> : <span className="size-14 shrink-0 rounded-field bg-cream" />}
                  <div className="min-w-0 flex-1">
                    <Link href={`/products/${p.id}`} className="line-clamp-2 font-medium wrap-anywhere hover:underline">{p.name}</Link>
                    <p className="text-sm text-muted">{(() => { const price = entryPrice(p, e, currency); return price === null ? tr("No price in {currency} yet", { currency }) : formatCurrency(price, currency); })()}</p>
                    <Badge tone={why ? "accent" : "success"} className="mt-1">{tr(why) || (e.soldOut ? tr("On show, sold out") : tr("On sale"))}</Badge>
                  </div>
                  <div className="flex shrink-0">
                    <Button type="button" size="sm" variant="ghost" aria-label={tr("Move {name} up", { name: p.name })} disabled={busy || i === 0} onClick={() => onMove(i, -1)}><ArrowUp /></Button>
                    <Button type="button" size="sm" variant="ghost" aria-label={tr("Move {name} down", { name: p.name })} disabled={busy || i === entries.length - 1} onClick={() => onMove(i, 1)}><ArrowDown /></Button>
                    <Button type="button" size="sm" variant="ghost" aria-label={tr("Remove {name} from the shop", { name: p.name })} disabled={busy} onClick={() => onRemove(e)}><X /></Button>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2 border-t border-line pt-3 text-sm">
                  {([["visible", "Show in shop"], ["featured", "Featured"], ["soldOut", "Sold out"]] as const).map(([key, label]) => (
                    <span key={key} className="flex items-center gap-2"><Switch checked={e[key]} disabled={busy} aria-label={`${tr(label)}: ${p.name}`} onChange={(ev) => onChange(e, { [key]: ev.target.checked })} /> {tr(label)}</span>
                  ))}
                </div>
                <Button asChild size="sm" variant="outline" className="mt-3"><Link href={`/stores/${e.storeId}/offers/${p.id}`}><Tag /> {tr("Price and offers")}</Link></Button>
                {offers.map((l) => <p key={l.id} className="mt-3 rounded-field bg-cream px-3 py-2 text-sm">{tr("Its landing page sells it at")} {formatCurrency(l.price, l.currency)}. <Link href={`/landing-pages/${l.id}`} className="underline underline-offset-2">{tr("Open the page")}</Link></p>)}
              </Card></li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
