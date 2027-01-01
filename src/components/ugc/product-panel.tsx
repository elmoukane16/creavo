"use client";

import Link from "next/link";
import { ExternalLink, Package, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shared/empty-state";
import { ProductImage } from "@/components/products/product-image";
import type { Product } from "@/lib/products/types";
import { formatCurrency } from "@/lib/utils";

interface Props {
  products: Product[] | null;
  selected: Product | null;
  loading: boolean;
  error: string | null;
  linkedProductMissing: boolean;
  onSelect: (id: string) => void;
}

export function ProductPanel({ products, selected, loading, error, linkedProductMissing, onSelect }: Props) {
  if (loading) return <Skeleton className="h-40" />;
  if (error) return <p role="alert" className="rounded-field bg-danger-soft p-3 text-sm text-danger">{error}</p>;
  if (!products || products.length === 0 || !selected) {
    return (
      <EmptyState icon={Package} title="Create a product first" description="Every video is linked to a saved product, so its details never have to be typed again.">
        <Button asChild variant="accent"><Link href="/products/new"><Plus /> Add product</Link></Button>
      </EmptyState>
    );
  }
  return (
    <div>
      {linkedProductMissing && <p role="status" className="mb-3 rounded-field bg-accent-soft p-3 text-sm text-accent-ink">The product in this link no longer exists. Showing your latest product instead.</p>}
      <label htmlFor="ugc-product" className="mb-1.5 block text-sm font-medium">Product</label>
      <Select id="ugc-product" value={selected.id} onChange={(e) => onSelect(e.target.value)}>
        {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
      </Select>

      <div className="mt-4 flex gap-4 rounded-card bg-cream/60 p-4">
        <ProductImage product={selected} className="size-20 shrink-0 rounded-field" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{selected.name}</p>
          <p className="mt-0.5 text-xs text-muted">{formatCurrency(selected.price, selected.currency)} · {selected.category} · {selected.targetCountry} · {selected.targetLanguage}</p>
          <p className="mt-2 line-clamp-3 text-sm text-muted">{selected.description || "No description saved for this product."}</p>
        </div>
      </div>

      <details className="group mt-3 rounded-field border border-line">
        <summary className="cursor-pointer select-none px-4 py-2.5 text-sm font-medium">Product information</summary>
        <dl className="space-y-3 border-t border-line px-4 py-3 text-sm">
          <div><dt className="text-xs text-muted">Target audience</dt><dd>{selected.targetAudience}</dd></div>
          <div><dt className="text-xs text-muted">Marketing tone</dt><dd>{selected.marketingTone}</dd></div>
          <div><dt className="text-xs text-muted">Features</dt><dd>{selected.features.length ? selected.features.join(", ") : "—"}</dd></div>
          <div><dt className="text-xs text-muted">Benefits</dt><dd>{selected.benefits.length ? selected.benefits.join(", ") : "—"}</dd></div>
        </dl>
      </details>
      <Link href={`/products/${selected.id}`} className="mt-3 inline-flex min-h-6 items-center gap-1.5 text-sm text-muted hover:text-ink">View product workspace <ExternalLink className="size-3.5" /></Link>
    </div>
  );
}