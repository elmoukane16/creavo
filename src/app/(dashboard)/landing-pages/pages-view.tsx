"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, ExternalLink, LayoutTemplate, Pencil, Plus } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useList } from "@/lib/commerce/use-list";
import { listOrders, listStores } from "@/lib/commerce/repository";
import { slugify } from "@/lib/products/slug";
import type { Product } from "@/lib/products/types";
import { useProducts } from "@/lib/products/use-products";
import { listPages, savePage } from "@/lib/storefront/repository";
import { PAGE_SECTIONS, type LandingPage } from "@/lib/storefront/types";
import { formatCurrency } from "@/lib/utils";

/** A first draft made only from what the merchant already wrote on the product. */
function draftFrom(product: Product, storeId: string | null): LandingPage {
  const suffix = crypto.randomUUID().slice(0, 5);
  return {
    id: crypto.randomUUID(), productId: product.id, storeId,
    slug: `${slugify(product.name).slice(0, 60).replace(/-+$/, "")}-${suffix}`,
    title: product.name.slice(0, 120), headline: "", description: product.description,
    price: product.price, compareAtPrice: product.compareAtPrice, currency: product.currency,
    benefits: product.benefits, faq: [], guarantee: "", deliveryNote: "",
    sections: PAGE_SECTIONS.map((s) => s.id), language: /english/i.test(product.targetLanguage) ? "en" : "fr",
    status: "draft", publishedAt: null,
  };
}

export function PagesView() {
  const router = useRouter();
  const { items: pages, error, refresh } = useList(listPages);
  const { items: orders } = useList(listOrders);
  const { items: stores } = useList(listStores);
  const { products } = useProducts();
  const [productId, setProductId] = React.useState("");
  const [creating, setCreating] = React.useState(false);
  const [createError, setCreateError] = React.useState("");

  async function create() {
    const product = products?.find((p) => p.id === productId) ?? products?.[0];
    if (!product) return;
    setCreating(true);
    setCreateError("");
    try {
      // With a single store there is nothing to choose; with several, the editor asks.
      const page = draftFrom(product, stores?.length === 1 ? stores[0].id : null);
      await savePage(page);
      router.push(`/landing-pages/${page.id}`);
    } catch (e) {
      setCreateError(e instanceof Error ? e.message : "Could not create the page.");
      setCreating(false);
    }
  }

  return (
    <>
      <PageHeader title="Landing Page Builder" description="Publish a product page with a cash-on-delivery order form." />

      <Card className="mb-6 p-4">
        {products && products.length === 0 ? (
          <p className="text-sm">Add a product first. <Link href="/products/new" className="font-medium underline">Add product</Link></p>
        ) : (
          <div className="flex flex-col gap-3 sm:flex-row">
            <Select aria-label="Product for the new page" value={productId} onChange={(e) => setProductId(e.target.value)} className="sm:max-w-xs">
              {(products ?? []).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </Select>
            <Button onClick={() => void create()} disabled={creating || !products?.length}><Plus /> {creating ? "Creating…" : "New page"}</Button>
          </div>
        )}
        {createError && <p role="alert" className="mt-2 text-sm text-accent-ink">{createError}</p>}
      </Card>

      {error ? (
        <Card><EmptyState icon={AlertTriangle} title="Could not load your pages" description={error}><Button variant="outline" onClick={() => void refresh()}>Try again</Button></EmptyState></Card>
      ) : pages === null ? (
        <Skeleton className="h-48" />
      ) : pages.length === 0 ? (
        <Card><EmptyState icon={LayoutTemplate} title="No landing pages yet" description="Choose a product above to create your first page." /></Card>
      ) : (
        <div className="space-y-3">
          {pages.map((p) => {
            const count = orders?.filter((o) => o.pageId === p.id).length;
            return (
              <Card key={p.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="flex items-center gap-2 font-medium"><span className="truncate">{p.title}</span><StatusBadge status={p.status} /></p>
                  <p className="truncate text-xs text-muted">/p/{p.slug} · {formatCurrency(p.price, p.currency)}{count === undefined ? "" : ` · ${count} ${count === 1 ? "order" : "orders"}`}</p>
                </div>
                <div className="flex gap-2">
                  {p.status === "published" && <Button asChild variant="outline" size="sm"><a href={`/p/${p.slug}`} target="_blank" rel="noreferrer"><ExternalLink /> View</a></Button>}
                  <Button asChild variant="outline" size="sm"><Link href={`/landing-pages/${p.id}`}><Pencil /> Edit</Link></Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </>
  );
}
