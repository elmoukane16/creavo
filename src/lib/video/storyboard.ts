import type { Product } from "@/lib/products/types";
import { formatCurrency } from "@/lib/utils";
import type { ConceptId, Scene } from "./types";

export const sceneId = () => `scn_${crypto.randomUUID().replace(/-/g, "").slice(0, 10)}`;

/** Spreads the total duration evenly over the scenes (one decimal). */
export function retime(scenes: Scene[], total: number): Scene[] {
  const each = scenes.length ? Math.round((total / scenes.length) * 10) / 10 : 0;
  return scenes.map((s) => ({ ...s, seconds: each }));
}

/**
 * Starting storyboard built ONLY from saved product facts (name, features, benefits, price).
 * Nothing is written by AI and no claim, offer or discount is invented.
 */
export function storyboardFor(product: Product, concept: ConceptId, imageIds: string[], total: number): Scene[] {
  const lines =
    concept === "showcase" ? product.features.slice(0, 3)
    : concept === "offer" ? [formatCurrency(product.price, product.currency)]
    : product.benefits.slice(0, 3);
  const captions = [product.name, ...lines];
  if (captions.length === 1) captions.push("");
  return retime(captions.map((caption, i) => ({ id: sceneId(), caption, seconds: 0, imageId: imageIds.length ? imageIds[i % imageIds.length] : null })), total);
}