import { Thumb } from "@/components/shared/thumb";
import type { Product } from "@/lib/products/types";

/** Main product image, or a neutral placeholder when the product has none (e.g. sample products). */
export function ProductImage({ product, className, seed = 0 }: { product: Product; className?: string; seed?: number }) {
  const main = product.images[0];
  if (!main) return <Thumb seed={seed} className={className} />;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={main.url} alt={product.name} className={`${className ?? ""} object-cover`} />;
}