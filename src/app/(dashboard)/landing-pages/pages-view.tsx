"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, Copy, ExternalLink, LayoutTemplate, Pencil } from "lucide-react";
import { useT } from "@/lib/i18n/use-t";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { GenerateList } from "@/components/landing-generator/product-list";
import { Skeleton } from "@/components/ui/skeleton";
import { useList } from "@/lib/commerce/use-list";
import { listStores } from "@/lib/commerce/repository";
import { useProducts } from "@/lib/products/use-products";
import { copyOf } from "@/lib/storefront/draft";
import { listPages, pageStats, savePage } from "@/lib/storefront/repository";
import { formatCurrency } from "@/lib/utils";

export function PagesView() {
  const tr = useT();
  const router = useRouter();
  const { items: pages, error, refresh } = useList(listPages);
  const { items: stats } = useList(pageStats);
  const { items: stores } = useList(listStores);
  const { products } = useProducts();
  const [creating, setCreating] = React.useState(false);
  const [createError, setCreateError] = React.useState("");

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

      <nav aria-label={tr("Pages")} className="mb-6 flex gap-6 border-b border-line text-sm font-medium"><span aria-current="page" className="-mb-px flex min-h-11 items-center border-b-2 border-accent">{tr("Landing pages")}</span><Link href="/stores" className="flex min-h-11 items-center text-muted hover:text-ink">{tr("Shop")}</Link></nav>
      <GenerateList stores={stores} products={products} />
      {createError && <p role="alert" className="mb-4 text-sm text-danger">{tr(createError)}</p>}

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
