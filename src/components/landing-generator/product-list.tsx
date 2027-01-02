"use client";

import * as React from "react";
import Link from "next/link";
import { useT } from "@/lib/i18n/use-t";
import { useLanguage } from "@/lib/language";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import type { Store } from "@/lib/commerce/types";
import { notReady } from "@/lib/landing/generate";
import type { Product } from "@/lib/products";
import { entryPrice, type ShopEntry } from "@/lib/shop/builder";
import { listEntries } from "@/lib/shop/repository";
import { formatPrice } from "@/lib/storefront/price";

/** The shop's products, each one tap away from a draft. */
export function GenerateList({ stores, products }: { stores: Store[] | null; products: Product[] | null | undefined }) {
  const tr = useT(), language = useLanguage();
  const [chosen, setChosen] = React.useState("");
  const [entries, setEntries] = React.useState<ShopEntry[] | null>(null);
  const [error, setError] = React.useState("");
  const store = stores?.find((s) => s.id === chosen) ?? stores?.[0];
  React.useEffect(() => { if (!store) return; let open = true; setEntries(null); listEntries({ storeId: store.id }).then((l) => { if (open) setEntries(l); }, (e: Error) => { if (open) { setError(e.message); setEntries([]); } }); return () => { open = false; }; }, [store?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const list = (entries ?? []).flatMap((e) => { const p = products?.find((x) => x.id === e.productId); return p && store ? [{ p, price: entryPrice(p, e, store.currency) }] : []; });
  return (
    <section className="mb-8">
      <Card className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between"><div><h2 className="text-lg font-semibold">{tr("Generate a landing page")}</h2><p className="mt-1 text-muted">{tr("Choose a product. STORAVID makes the page with its photos, its price and its colour.")}</p></div>
        {(stores?.length ?? 0) > 1 && <Select aria-label={tr("Store")} value={store?.id} onChange={(e) => setChosen(e.target.value)} className="sm:max-w-44">{stores!.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select>}</Card>
      {error && <p role="alert" className="mt-3 text-sm text-danger">{tr(error)}</p>}
      {stores?.length === 0 ? <p className="mt-4 text-sm">{tr("Create your store first, then put a product in it.")} <Link href="/stores" className="underline underline-offset-2">{tr("Create your store")}</Link></p>
        : !entries || !products ? <Skeleton className="mt-4 h-40" />
        : !list.length ? <p className="mt-4 text-sm">{tr("This shop has no product yet.")} {store && <Link href={`/stores/${store.id}/shop`} className="underline underline-offset-2">{tr("Add a product")}</Link>}</p>
        : <ul className="mt-3 divide-y divide-line">{list.map(({ p, price }) => { const first = notReady(p, price); return (
          <li key={p.id} className="flex items-center gap-4 py-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {p.images[0]?.url ? <img src={p.images[0].url} alt="" className="size-16 shrink-0 rounded-card object-cover" /> : <span className="size-16 shrink-0 rounded-card bg-cream" />}
            <div className="min-w-0 flex-1"><p className="truncate font-semibold">{p.name}</p><p className="text-sm text-muted">{first ? tr(first) : `${formatPrice(price!, store!.currency, language)}, ${p.images.length === 1 ? tr("1 photo") : tr("{n} photos", { n: p.images.length })}`}</p></div>
            {first ? <Button asChild variant="outline"><Link href={p.images.length ? `/stores/${store!.id}/offers/${p.id}` : `/products/${p.id}/edit`}>{tr("Add")}</Link></Button> : <Button asChild><Link href={`/landing-pages/generate?product=${p.id}&store=${store!.id}`}>{tr("Generate")}</Link></Button>}
          </li>); })}</ul>}
      <p className="mt-2 text-sm text-muted">{tr("The same button is on each product’s page.")}</p>
    </section>
  );
}
