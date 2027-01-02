"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, Copy, ExternalLink, LayoutTemplate, Pencil, Plus } from "lucide-react";
import { useT } from "@/lib/i18n/use-t";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useList } from "@/lib/commerce/use-list";
import { listStores } from "@/lib/commerce/repository";
import { useProducts } from "@/lib/products/use-products";
import { routineFrom } from "@/lib/landing/blocks";
import { getStorefront } from "@/lib/shop/repository";
import { copyOf, draftFrom } from "@/lib/storefront/draft";
import { readyThemes, type ThemeId } from "@/lib/themes/registry";
import { listPages, pageStats, savePage } from "@/lib/storefront/repository";
import { formatCurrency } from "@/lib/utils";

export function PagesView() {
  const tr = useT();
  const router = useRouter();
  const { items: pages, error, refresh } = useList(listPages);
  const { items: stats } = useList(pageStats);
  const { items: stores } = useList(listStores);
  const { products } = useProducts();
  const [productId, setProductId] = React.useState("");
  const [storeId, setStoreId] = React.useState("");
  const [style, setStyle] = React.useState<ThemeId>("pousse");
  const [creating, setCreating] = React.useState(false);
  const [createError, setCreateError] = React.useState("");

  async function create() {
    const product = products?.find((p) => p.id === productId) ?? products?.[0];
    if (!product) return;
    setCreating(true);
    setCreateError("");
    try {
      const store = stores?.find((s) => s.id === storeId) ?? stores?.[0] ?? null;
      const shop = store && await getStorefront(store.id).catch(() => null);
      const draft = draftFrom(product, store?.id ?? null);
      const language = shop?.language ?? draft.language;
      const page = { ...draft, language, template: "routine" as const, style, blocks: routineFrom(product, shop, language) };
      await savePage(page);
      router.push(`/landing-pages/${page.id}`);
    } catch (e) {
      setCreateError(e instanceof Error ? e.message : "Could not create the page.");
      setCreating(false);
    }
  }

  async function duplicate(id: string) {
    const page = pages?.find((p) => p.id === id);
    if (!page || creating) return;
    setCreating(true); setCreateError("");
    try { const copy = copyOf(page); await savePage(copy); router.push(`/landing-pages/${copy.id}`); } catch (e) { setCreateError(e instanceof Error ? e.message : "Could not create the page."); setCreating(false); }
  }
  const rate = (part: number, all: number) => (all > 0 ? `${Math.round((part / all) * 100)} %` : "—");

  return (
    <>
      <PageHeader title={tr("Landing Page Builder")} description={tr("Publish a product page with a cash-on-delivery order form.")} />

      <Card className="mb-6 p-4">
        {products && products.length === 0 ? (
          <p className="text-sm">{tr("Add a product first.")} <Link href="/products/new" className="font-medium underline">{tr("Add product")}</Link></p>
        ) : (
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <Select aria-label={tr("Product for the new page")} value={productId} onChange={(e) => setProductId(e.target.value)} className="sm:max-w-xs">
              {(products ?? []).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </Select>
            {(stores?.length ?? 0) > 1 && <Select aria-label={tr("Store")} value={storeId || stores![0].id} onChange={(e) => setStoreId(e.target.value)} className="sm:max-w-44">{stores!.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select>}
            <Select aria-label={tr("Model")} value="routine" onChange={() => undefined} className="sm:max-w-52"><option value="routine">{tr("Routine: benefits, use, offer")}</option></Select>
            <Select aria-label={tr("Style")} value={style} onChange={(e) => setStyle(e.target.value as ThemeId)} className="sm:max-w-36">{readyThemes.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</Select>
            <Button onClick={() => void create()} disabled={creating || !products?.length}><Plus /> {creating ? tr("Creating…") : tr("New page")}</Button>
          </div>
        )}
        {createError && <p role="alert" className="mt-2 text-sm text-danger">{tr(createError)}</p>}
      </Card>

      {error ? (
        <Card><EmptyState icon={AlertTriangle} title={tr("Could not load your pages")} description={tr(error)}><Button variant="outline" onClick={() => void refresh()}>{tr("Try again")}</Button></EmptyState></Card>
      ) : pages === null ? (
        <Skeleton className="h-48" />
      ) : pages.length === 0 ? (
        <Card><EmptyState icon={LayoutTemplate} title={tr("No landing pages yet")} description={tr("Choose a product above to create your first page.")} /></Card>
      ) : (
        <div className="space-y-3">
          {pages.map((p) => {
            const own = (stats ?? []).filter((s) => s.pageId === p.id).sort((a, b) => b.visits - a.visits);
            const sum = (k: "visits" | "orders" | "delivered") => own.reduce((n, s) => n + s[k], 0);
            return (
              <Card key={p.id} className="p-4"><div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="flex items-center gap-2 font-medium"><span className="truncate">{p.title}</span><StatusBadge status={p.status} /></p>
                  <p className="truncate text-xs text-muted">/p/{p.slug}{p.template ? "" : ` · ${formatCurrency(p.price, p.currency)}`}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" size="sm" disabled={creating} onClick={() => void duplicate(p.id)}><Copy /> {tr("Duplicate")}</Button>
                  {p.status === "published" && <Button asChild variant="outline" size="sm"><a href={`/p/${p.slug}`} target="_blank" rel="noreferrer"><ExternalLink /> {tr("View")}</a></Button>}
                  <Button asChild variant="outline" size="sm"><Link href={`/landing-pages/${p.id}`}><Pencil /> {tr("Edit")}</Link></Button>
                </div></div>
                {own.length > 0 && (
                  <div className="mt-4 border-t border-line pt-3">
                    <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">{([["Visits", String(sum("visits"))], ["Orders", String(sum("orders"))], ["Order rate", rate(sum("orders"), sum("visits"))], ["Delivery rate", rate(sum("delivered"), sum("orders"))]] as const).map(([k, v]) => <div key={k}><dt className="text-xs text-muted">{tr(k)}</dt><dd className="font-semibold tabular-nums">{v}</dd></div>)}</dl>
                    <details className="mt-2"><summary className="flex min-h-11 cursor-pointer items-center text-sm text-muted">{tr("By ad")}</summary>
                      <ul className="space-y-1.5 text-sm">{own.slice(0, 20).map((s) => <li key={s.ad} className="flex justify-between gap-4"><span className="min-w-0 truncate">{s.ad || tr("Source unknown")}</span><span className="shrink-0 text-muted tabular-nums">{tr("{a} visits, {b} orders, {c} delivered", { a: s.visits, b: s.orders, c: s.delivered })}</span></li>)}</ul></details>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </>
  );
}
