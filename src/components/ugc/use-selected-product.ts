"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useProducts } from "@/lib/products/use-products";

/** Product context for studio pages: ?product=<id> drives the selection, so it survives refresh and links. */
export function useSelectedProduct() {
  const { products, error, loading } = useProducts();
  const params = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const requested = params.get("product");
  const match = products?.find((p) => p.id === requested) ?? null;
  const selected = match ?? products?.[0] ?? null;

  return {
    products, error, loading, selected,
    /** True when the link pointed to a product that no longer exists. */
    linkedProductMissing: Boolean(requested && products && !match),
    select: (id: string) => router.replace(`${pathname}?product=${encodeURIComponent(id)}`, { scroll: false }),
  };
}