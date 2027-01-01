import type { PageLanguage } from "../storefront/types";

export const SHOP_SECTIONS = [
  { id: "cover", label: "Cover" },
  { id: "featured", label: "Featured products" },
  { id: "categories", label: "Categories" },
  { id: "newest", label: "Newest products" },
  { id: "steps", label: "How ordering works" },
  { id: "about", label: "About the shop" },
] as const;
export type ShopSection = (typeof SHOP_SECTIONS)[number]["id"];

export const SHOP_LAYOUTS = [
  { id: "classic", label: "Classic", hint: "Light cover, rounded photos" },
  { id: "bold", label: "Bold", hint: "Large cover panel in your colour" },
] as const;
export type ShopLayout = (typeof SHOP_LAYOUTS)[number]["id"];

/** What every visitor may know about a published shop. The builder's preview uses the same shape. */
export interface PublicShop {
  slug: string; name: string; currency: string; language: PageLanguage;
  tagline: string; about: string; accent: string; layout: ShopLayout; sections: ShopSection[];
  logoPath: string; coverPath: string; phone: string; whatsapp: string;
  deliveryNote: string; returnsNote: string; categories: string[];
}

export interface ShopCard {
  id: string; slug: string; name: string; category: string;
  price: number; compareAtPrice: number | null; soldOut: boolean;
  /** Path of the small photo in the public folder, or a full address in the builder's preview. */
  image: string;
  /** Has sizes, colours or models to choose from. Missing until migration 0016 is applied. */
  options?: boolean;
}

export interface ShopVariant { id: string; color: string; size: string; model: string; price: number; compareAtPrice: number | null; soldOut: boolean }

export interface ShopProduct extends ShopCard { description: string; benefits: string[]; features: string[]; images: string[]; variants?: ShopVariant[] }
