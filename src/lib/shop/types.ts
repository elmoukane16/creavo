import type { Guarantee } from "../landing/words";
import type { PageLanguage } from "../storefront/types";
import type { ThemeId } from "../themes/registry";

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
/** One picture of the home page's slideshow. Its link stays inside the shop: "products", "products/serum", "c/beauty" or "info". */
export interface Slide { id: string; phone: string; desktop: string; title: string; text: string; button: string; link: string; hidden?: boolean }

export interface PublicShop {
  slug: string; name: string; currency: string; language: PageLanguage;
  tagline: string; about: string; accent: string; layout: ShopLayout; sections: ShopSection[];
  logoPath: string; coverPath: string; phone: string; whatsapp: string;
  deliveryNote: string; returnsNote: string; categories: string[];
  /** Empty: the design from before themes. */
  theme?: ThemeId | ""; slides?: Slide[]; country?: string;
  /** Null: told on the phone. 0: free. Only used with a theme. */
  deliveryFee?: number | null;
  /** What the merchant accepts. Only this is promised, here and on landing pages. */
  guarantee?: Guarantee;
}

export interface ShopCard {
  id: string; slug: string; name: string; category: string;
  price: number; compareAtPrice: number | null; soldOut: boolean;
  /** Path of the small photo in the public folder, or a full address in the builder's preview. */
  image: string;
  /** Has sizes, colours or models to choose from. Missing until migration 0016 is applied. */
  options?: boolean;
  /** The colour around the photo, and where it is even enough to melt into the page: everywhere, above and below, or nowhere. */
  edge?: string; fade?: Fade;
}
export type Fade = "all" | "band" | "";
/** An offer on several identical pieces, as the database computed it. */
export interface QuantityOffer { quantity: number; total: number; saved: number }
/** What the merchant calls the options and the pieces: "Contenance", "flacon", "flacons". */
export interface OptionLabels { color?: string; size?: string; model?: string; one?: string; many?: string }

export interface ShopVariant { id: string; color: string; size: string; model: string; price: number; compareAtPrice: number | null; soldOut: boolean; stock?: number | null; /** Position of its photo. */ photo?: number | null; offers?: QuantityOffer[] }

export interface ShopProduct extends ShopCard { description: string; benefits: string[]; features: string[]; images: string[]; variants?: ShopVariant[]; stock?: number | null; labels?: OptionLabels; offers?: QuantityOffer[]; photos?: { s: string; l: string; edge?: string; fade?: Fade }[] }
