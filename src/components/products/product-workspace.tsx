"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Tag, Globe, Languages, MessageSquareQuote, PackageX, Pencil, Target, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shared/empty-state";
import { StatusBadge } from "@/components/shared/status-badge";
import { Thumb } from "@/components/shared/thumb";
import { AiToolGrid } from "./ai-tool-grid";
import { ProductHistory } from "./product-history";
import { VariantsCard } from "./variants-card";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { productRepository } from "@/lib/products";
import { supabaseEnabled } from "@/lib/supabase/env";
import { useProduct } from "@/lib/products/use-products";
import { cn, formatCurrency, formatDate } from "@/lib/utils";

export function ProductWorkspace({ id }: { id: string }) {
  const router = useRouter();
  const { product, error, loading } = useProduct(id);
  const [active, setActive] = React.useState(0);
  const [confirm, setConfirm] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [deleteError, setDeleteError] = React.useState<string | null>(null);

  if (loading) {
    return (
      <div role="status" aria-label="Loading product">
        <Skeleton className="mb-4 h-5 w-40" /><Skeleton className="mb-6 h-10 w-72" />
        <div className="grid gap-6 lg:grid-cols-2"><Skeleton className="aspect-square" /><Skeleton className="h-96" /></div>
      </div>
    );
  }
  if (error || !product) {
    return (
      <>
      <Breadcrumbs items={[{ label: "Products", href: "/products" }, { label: "Not found" }]} />
      <Card>
        <EmptyState icon={PackageX} title="Product not found" description={error ?? "It may have been deleted, or it is stored in a different browser."}>
          <Button asChild variant="outline"><Link href="/products">Back to products</Link></Button>
        </EmptyState>
      </Card>
      </>
    );
  }

  async function remove() {
    setBusy(true); setDeleteError(null);
    try { await productRepository.remove(id); router.push("/products"); }
    catch (e) { setDeleteError(e instanceof Error ? e.message : "Could not delete the product."); setBusy(false); }
  }

  const hero = product.images[Math.min(active, product.images.length - 1)];
  const discount = product.compareAtPrice ? Math.round((1 - product.price / product.compareAtPrice) * 100) : 0;

  return (
    <>
      <Breadcrumbs items={[{ label: "Products", href: "/products" }, { label: product.name }]} />
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="break-words text-3xl font-semibold leading-tight tracking-[-0.035em] sm:text-4xl">{product.name}</h1>
            <StatusBadge status={product.status} />
            {product.isDemo && <Badge tone="accent">Demo</Badge>}
          </div>
          <p className="mt-1.5 text-sm text-muted">{product.category} · Updated {formatDate(product.updatedAt)}</p>
        </div>
        <div className="flex shrink-0 gap-2">
          <Button asChild variant="outline"><Link href={`/products/${id}/edit`}><Pencil /> Edit product</Link></Button>
          <Button variant="outline" onClick={() => { setDeleteError(null); setConfirm(true); }} aria-label="Delete product"><Trash2 /> <span className="hidden sm:inline">Delete</span></Button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="overflow-hidden p-4">
          {hero ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={hero.url} alt={product.name} className="aspect-square w-full rounded-field bg-cream object-cover" />
          ) : (
            <Thumb className="aspect-square w-full" label="No product image" />
          )}
          {product.images.length > 1 && (
            <ul className="mt-3 grid grid-cols-5 gap-2 sm:grid-cols-6">
              {product.images.map((img, i) => (
                <li key={img.id}>
                  <button onClick={() => setActive(i)} aria-label={`Show image ${i + 1}`} aria-pressed={i === active} className={cn("block w-full overflow-hidden rounded-field border-2", i === active ? "border-accent" : "border-transparent")}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={img.url} alt="" className="aspect-square w-full object-cover" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <CardContent className="space-y-6 p-6">
            <div>
              <p className="flex flex-wrap items-baseline gap-2.5 text-3xl font-semibold tracking-tight">
                {formatCurrency(product.price, product.currency)}
                {product.compareAtPrice && <span className="text-base font-normal text-muted line-through">{formatCurrency(product.compareAtPrice, product.currency)}</span>}
                {discount > 0 && <Badge tone="success">Save {discount}%</Badge>}
              </p>
            </div>
            <div>
              <h2 className="mb-2 text-sm font-semibold">Description</h2>
              <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-muted">{product.description || "No description yet."}</p>
            </div>
            <dl className="grid gap-4 border-t border-line pt-5 sm:grid-cols-2">
              <div className="flex gap-3"><Tag className="mt-0.5 size-4 shrink-0 text-accent" /><div><dt className="text-xs text-muted">Category</dt><dd className="text-sm font-medium">{product.category}</dd></div></div>
              <div className="flex gap-3"><Globe className="mt-0.5 size-4 shrink-0 text-accent" /><div><dt className="text-xs text-muted">Target country</dt><dd className="text-sm font-medium">{product.targetCountry}</dd></div></div>
              <div className="flex gap-3"><Languages className="mt-0.5 size-4 shrink-0 text-accent" /><div><dt className="text-xs text-muted">Content language</dt><dd className="text-sm font-medium">{product.targetLanguage}</dd></div></div>
              <div className="flex gap-3"><MessageSquareQuote className="mt-0.5 size-4 shrink-0 text-accent" /><div><dt className="text-xs text-muted">Marketing tone</dt><dd className="text-sm font-medium">{product.marketingTone}</dd></div></div>
              <div className="flex gap-3"><Target className="mt-0.5 size-4 shrink-0 text-accent" /><div className="min-w-0"><dt className="text-xs text-muted">Target audience</dt><dd className="break-words text-sm font-medium">{product.targetAudience}</dd></div></div>
            </dl>
          </CardContent>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 md:grid-cols-2">
        {([["Features", product.features], ["Benefits", product.benefits]] as const).map(([title, items]) => (
          <Card key={title}>
            <CardHeader><CardTitle>{title}</CardTitle></CardHeader>
            <CardContent>
              {items.length === 0 ? <p className="text-sm text-muted">None added yet.</p> : (
                <ul className="space-y-2">{items.map((f) => <li key={f} className="flex gap-2.5 text-sm"><span className="mt-2 size-1.5 shrink-0 rounded-full bg-accent" />{f}</li>)}</ul>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      {supabaseEnabled && <div className="mt-6"><VariantsCard key={product.id} product={product} /></div>}

      <div className="mt-10"><AiToolGrid productId={product.id} /></div>
      <div className="mt-10"><ProductHistory productId={product.id} /></div>

      <ConfirmDialog
        open={confirm} busy={busy} error={deleteError} title="Delete this product?"
        description={<>“{product.name}” and its images will be permanently removed. This cannot be undone.</>}
        onConfirm={remove} onCancel={() => setConfirm(false)}
      />
    </>
  );
}