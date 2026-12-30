export type ProductStatus = "active" | "draft" | "archived";

export interface ProductImage {
  id: string;
  name: string;
  /** Local MVP: downscaled data URL. Supabase: replace with a Storage path / public URL. */
  url: string;
  size: number;
  type: string;
  /** Location in Supabase Storage. Absent for images that only exist in the browser. */
  path?: string;
}

export interface Product {
  id: string;
  /** Authenticated owner. Used for Row Level Security once Supabase is connected. */
  ownerId: string;
  name: string;
  slug: string;
  description: string;
  images: ProductImage[];
  price: number;
  compareAtPrice: number | null;
  currency: string;
  features: string[];
  benefits: string[];
  category: string;
  /** The seller's own stock code. */
  sku?: string;
  targetCountry: string;
  targetLanguage: string;
  targetAudience: string;
  marketingTone: string;
  status: ProductStatus;
  /** True for sample products loaded from src/lib/data/demo-products.ts. Never set for user-created products. */
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

/** Fields supplied by the user when creating or editing a product. */
export type ProductInput = Omit<Product, "id" | "ownerId" | "slug" | "isDemo" | "createdAt" | "updatedAt">;