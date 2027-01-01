"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Plus } from "lucide-react";
import { useT } from "@/lib/i18n/use-t";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { ProductImage } from "@/components/products/product-image";
import { useProducts } from "@/lib/products/use-products";
import { formatCurrency } from "@/lib/utils";

/**
 * Product context for every AI tool. Reads ?product=<id>, lets the user switch product,
 * and submits the chosen ID as the `product` form field (the brief is built server-side
 * from the saved profile; see src/lib/ai/product-brief.ts).
 */
function Inner({ label }: { label: string }) {
  const tr = useT();
  const { products, error, loading } = useProducts();
  const params = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();

  if (loading) return <Skeleton className="h-24" />;
  if (error) return <p role="alert" className="rounded-field bg-danger-soft p-3 text-sm text-danger">{tr(error)}</p>;
  if (!products || products.length === 0) {
    return (
      <div className="rounded-card border border-dashed border-line bg-cream/40 p-5 text-center">
        <p className="text-sm font-medium">{tr("Create a product first")}</p>
        <p className="mx-auto mt-1 max-w-xs text-xs text-muted">{tr("STORAVID tools work from a saved product profile, so everything you generate stays on-brand.")}</p>
        <Button asChild size="sm" variant="accent" className="mt-4"><Link href="/products/new"><Plus /> {tr("Add product")}</Link></Button>
      </div>
    );
  }

  const requested = params.get("product");
  const selected = products.find((p) => p.id === requested) ?? products[0];

  return (
    <div>
      <label htmlFor="product-select" className="mb-1.5 block text-sm font-medium">{tr(label)}</label>
      <Select id="product-select" name="product" value={selected.id} onChange={(e) => router.replace(`${pathname}?product=${encodeURIComponent(e.target.value)}`, { scroll: false })}>
        {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
      </Select>
      <Link href={`/products/${selected.id}`} className="mt-3 flex items-center gap-3 rounded-field bg-cream/60 p-3 transition-colors hover:bg-cream">
        <ProductImage product={selected} className="size-12 shrink-0 rounded-md" />
        <span className="min-w-0 text-xs text-muted">
          <span className="block truncate text-sm font-medium text-ink">{selected.name}</span>
          {formatCurrency(selected.price, selected.currency)} · {tr(selected.targetCountry)} · {tr(selected.targetLanguage)}
        </span>
      </Link>
    </div>
  );
}

export function ProductSelect({ label = "Product" }: { label?: string }) {
  return (
    <React.Suspense fallback={<Skeleton className="h-24" />}>
      <Inner label={label} />
    </React.Suspense>
  );
}