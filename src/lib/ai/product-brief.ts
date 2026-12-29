import type { Product } from "@/lib/products/types";

/**
 * Structured product context for AI providers. Every generation request carries a product ID
 * (input.product); a server-side adapter should load the saved profile and build this brief
 * so prompts always come from the same single source of truth.
 */
export interface ProductBrief {
  name: string;
  description: string;
  category: string;
  price: { amount: number; compareAt: number | null; currency: string };
  features: string[];
  benefits: string[];
  market: { country: string; language: string; audience: string; tone: string };
  imageUrls: string[];
}

export function buildProductBrief(p: Product): ProductBrief {
  return {
    name: p.name,
    description: p.description,
    category: p.category,
    price: { amount: p.price, compareAt: p.compareAtPrice, currency: p.currency },
    features: p.features,
    benefits: p.benefits,
    market: { country: p.targetCountry, language: p.targetLanguage, audience: p.targetAudience, tone: p.marketingTone },
    imageUrls: p.images.map((i) => i.url),
  };
}