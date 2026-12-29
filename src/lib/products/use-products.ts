"use client";

import * as React from "react";
import { productRepository } from "./index";
import type { Product } from "./types";

function message(e: unknown) {
  return e instanceof Error ? e.message : "Something went wrong while loading products.";
}

export function useProducts() {
  const [products, setProducts] = React.useState<Product[] | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const refresh = React.useCallback(async () => {
    try {
      setError(null);
      setProducts(await productRepository.list());
    } catch (e) {
      setError(message(e));
    }
  }, []);

  React.useEffect(() => { void refresh(); }, [refresh]);
  return { products, error, loading: products === null && !error, refresh };
}

/** `product` is undefined while loading, null when not found. */
export function useProduct(id: string | null | undefined) {
  const [product, setProduct] = React.useState<Product | null | undefined>(undefined);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!id) { setProduct(null); return; }
    let live = true;
    productRepository.get(id).then((p) => live && setProduct(p)).catch((e) => live && setError(message(e)));
    return () => { live = false; };
  }, [id]);

  return { product, error, loading: product === undefined && !error };
}