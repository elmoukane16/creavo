/** Merchant-side shop records and the rules the builder shows. No framework imports, so it can be tested directly. */
import type { Store } from "../commerce/types";
import type { Product } from "../products/types";
import { slugify } from "../products/slug.ts";
import { whatsappLink } from "../crm/summary.ts";
import type { PageLanguage } from "../storefront/types";
import { isReadableAccent } from "./colors.ts";
import { currencyOf, languageOf } from "../currency.ts";
import type { Guarantee } from "../landing/words";
import type { Pricing } from "../pricing/engine.ts";
import type { ThemeId } from "../themes/registry.ts";
import { SHOP_SECTIONS, type Fade, type ShopLayout, type ShopSection, type Slide } from "./types.ts";

export interface Storefront {
  storeId: string; slug: string; status: "draft" | "published"; publishedAt: string | null; language: PageLanguage;
  tagline: string; about: string; accent: string; layout: ShopLayout; sections: ShopSection[];
  logoPath: string; coverPath: string; phone: string; whatsapp: string; deliveryNote: string; returnsNote: string;
  theme: ThemeId | ""; slides: Slide[]; deliveryFee: number | null; guarantee: Guarantee;
}

/** Public photo copies: small for lists, large for the product page. */
export interface ShopMedia { id: string; s: string; l: string; edge?: string; fade?: Fade }
export interface ShopEntry { storeId: string; productId: string; visible: boolean; featured: boolean; soldOut: boolean; position: number; media: ShopMedia[];
  /** The price typed for this shop, and the currency it was typed in. Without one, the product's own price counts. */
  price?: number | null; priceCurrency?: string; pricing?: Pricing }

/** What a product starts from in a shop, or null when it has no price in the shop's currency. Nothing is ever converted. */
export const entryPrice = (product: Pick<Product, "price" | "currency">, entry: Pick<ShopEntry, "price" | "priceCurrency">, currency: string): number | null =>
  entry.price != null && entry.priceCurrency === currency ? entry.price : product.currency === currency ? product.price : null;

export const newStorefront = (store: Store): Storefront => {
  const slug = slugify(store.name).slice(0, 50).replace(/-+$/, "");
  return {
    storeId: store.id, slug: slug.length < 3 ? `shop-${store.id.slice(0, 5)}` : slug, status: "draft", publishedAt: null, language: store.country && currencyOf(store.country) ? languageOf(store.country) : "fr",
    tagline: "", about: "", accent: "#b8470f", layout: "classic", sections: SHOP_SECTIONS.map((s) => s.id),
    logoPath: "", coverPath: "", phone: "", whatsapp: "", deliveryNote: "", returnsNote: "", theme: "", slides: [], deliveryFee: null, guarantee: { cod: true },
  };
};

/** Why buyers cannot see a product, or "" when they can. The database applies the same rules. */
export function hiddenReason(product: Product, entry: Pick<ShopEntry, "visible" | "price" | "priceCurrency">, currency: string): string {
  if (product.status !== "active") return `The product is ${product.status}`;
  if (entryPrice(product, entry, currency) === null) return `No price in ${currency} for this store yet`;
  if (!product.images.length) return "It has no photo";
  return entry.visible ? "" : "Hidden by you";
}

const PHONE = /^[0-9+() .-]{6,30}$/;

export function shopErrors(s: Storefront): string[] {
  return [
    ...(!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(s.slug) || s.slug.length < 3 || s.slug.length > 60 ? ["The address needs 3 to 60 characters: small letters, numbers and single hyphens."] : []),
    ...(!isReadableAccent(s.accent) ? ["Choose a darker colour: white text on it would be hard to read."] : []),
    ...(s.phone && !PHONE.test(s.phone) ? ["Check the phone number."] : []),
    ...(s.whatsapp && !(PHONE.test(s.whatsapp) && whatsappLink(s.whatsapp)) ? ["Start the WhatsApp number with your country code, for example +221."] : []),
  ];
}

/** What still has to be done before buyers can be let in. */
export function missingToPublish(s: Storefront, store: Store, onSale: number): string[] {
  return [
    ...(store.status !== "active" ? ["Set this store to active in My Stores."] : []),
    ...(onSale === 0 ? ["Add at least one product buyers can see."] : []),
    ...(!s.phone.trim() && !s.whatsapp.trim() ? ["Add a phone or WhatsApp number."] : []),
    ...(!s.deliveryNote.trim() ? ["Describe where and how fast you deliver."] : []),
    ...(!s.returnsNote.trim() ? ["Explain what happens if a buyer refuses or returns a product."] : []),
  ];
}

/** Which photo copies to make and which to delete, so the public folder holds only what buyers can see. */
export function mediaPlan(entry: ShopEntry, product: Product, shown: boolean) {
  const wanted = shown ? product.images : [];
  const kept = wanted.flatMap((i) => entry.media.find((m) => m.id === i.id) ?? []);
  return {
    make: wanted.filter((i) => !entry.media.some((m) => m.id === i.id)),
    kept,
    drop: entry.media.filter((m) => !wanted.some((i) => i.id === m.id)),
    /** Also true when only the order changed. */
    changed: entry.media.map((m) => m.id).join() !== wanted.map((i) => i.id).join(),
  };
}
