"use client";

import Link from "next/link";
import { useT } from "@/lib/i18n/use-t";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { StatusBadge } from "@/components/shared/status-badge";
import { ProductImage } from "./product-image";
import { ProductActions } from "./product-actions";
import type { Product } from "@/lib/products/types";
import { formatCurrency } from "@/lib/utils";

export function ProductCard({ product, seed, onDelete }: { product: Product; seed: number; onDelete: () => void }) {
  const tr = useT();
  return (
    <Card className="group overflow-hidden transition-shadow hover:shadow-sm">
      <div className="relative">
        <Link href={`/products/${product.id}`} aria-label={tr("Open {name}", { name: product.name })}>
          <ProductImage product={product} seed={seed} className="aspect-square w-full" />
        </Link>
        <div className="absolute right-2.5 top-2.5"><ProductActions id={product.id} name={product.name} onDelete={onDelete} /></div>
        {product.isDemo && <Badge tone="accent" className="absolute left-2.5 top-2.5">{tr("Demo")}</Badge>}
      </div>
      <div className="p-4">
        <Link href={`/products/${product.id}`} className="block truncate py-0.5 text-sm font-medium hover:underline">{product.name}</Link>
        <p className="mt-0.5 truncate text-xs text-muted">{tr(product.category)} · {tr(product.targetCountry)}</p>
        <div className="mt-3 flex items-center justify-between gap-2">
          <p className="text-sm font-semibold">
            {formatCurrency(product.price, product.currency)}
            {product.compareAtPrice && <span className="ml-1.5 text-xs font-normal text-muted line-through">{formatCurrency(product.compareAtPrice, product.currency)}</span>}
          </p>
          <StatusBadge status={product.status} />
        </div>
        <Button asChild variant="outline" size="sm" className="mt-3 w-full"><Link href={`/products/${product.id}`}>{tr("View product")}</Link></Button>
      </div>
    </Card>
  );
}