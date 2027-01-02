/** Landing pages of the new kind: one product, no menu, made of blocks. Rules only, so they can be tested directly. */
import type { Variant } from "../products/variants.ts";
import type { Product } from "../products/types";
import { offerPrice, variantPrice, type Pricing } from "../pricing/engine.ts";
import type { Storefront } from "../shop/builder";
import type { PublicShop, QuantityOffer, ShopProduct } from "../shop/types";
import type { Faq, PageLanguage } from "../storefront/types";
import type { ThemeId } from "../themes/registry";

export type BlockType = "hero" | "benefits" | "steps" | "photo" | "compare" | "box" | "variants" | "offers" | "form" | "faq";
export interface BlockItem { title: string; text: string; /** Id of one of the product's photos. */ photo?: string }
export interface Block { id: string; type: BlockType; hidden?: boolean; title?: string; text?: string; button?: string; photo?: string; items?: BlockItem[] }
export type LandingTemplate = "" | "routine";

/** What can be added today. Videos come with the "Démonstration" model, and reviews once real buyers can leave them. */
export const BLOCKS: { type: BlockType; label: string; hint: string; /** Needed once, so never removed. */ fixed?: boolean; items?: number }[] = [
  { type: "hero", label: "Opening", hint: "Title, photo, price and button", fixed: true },
  { type: "variants", label: "Variants", hint: "The colours, sizes and models of the product" },
  { type: "benefits", label: "Benefits", hint: "What the product really does", items: 6 },
  { type: "steps", label: "How to use it", hint: "Three short steps, with a photo each", items: 3 },
  { type: "photo", label: "Photo", hint: "One of the product's photos, full width" },
  { type: "compare", label: "Without and with", hint: "Two short texts side by side", items: 2 },
  { type: "box", label: "In the parcel", hint: "What the buyer receives", items: 6 },
  { type: "offers", label: "Offers", hint: "How many pieces, with your offers" },
  { type: "form", label: "Order form", hint: "Name, phone, city and address", fixed: true },
  { type: "faq", label: "Questions", hint: "Questions buyers ask, with your answers", items: 8 },
];

export interface PublicLanding {
  slug: string; template: LandingTemplate; style: ThemeId; language: PageLanguage; title: string; shareTitle: string; sharePhoto: string;
  blocks: Block[]; photos: Record<string, { s: string; l: string; edge?: string; fade?: "all" | "band" | "" }>; product: ShopProduct; shop: PublicShop;
}

/** A block with nothing in it is not shown to buyers, and the merchant is told. */
export function isEmpty(b: Block): boolean {
  if (b.type === "photo") return !b.photo;
  if (["benefits", "steps", "box", "faq"].includes(b.type)) return !filled(b).length;
  if (b.type === "compare") return (b.items ?? []).filter((i) => i.text.trim()).length < 2;
  if (b.type === "hero") return !b.title?.trim();
  return false;
}
/** A question needs its answer; everything else needs at least its title. */
export const filled = (b: Block) => (b.items ?? []).filter((i) => i.title.trim() && (b.type !== "faq" || i.text.trim()));

const block = (type: BlockType, more: Partial<Block> = {}): Block => ({ id: `${type}-${crypto.randomUUID().slice(0, 6)}`, type, ...more });
export const newBlock = (type: BlockType): Block => block(type, { items: ["benefits", "steps", "box", "faq"].includes(type) ? [{ title: "", text: "" }] : type === "compare" ? [{ title: "", text: "" }, { title: "", text: "" }] : undefined });

const split = (text: string): BlockItem => { const [title, ...rest] = text.split(/\s*[:–—]\s+/); return rest.length && title.length <= 60 ? { title, text: rest.join(" : ") } : { title: text, text: "" }; };

/** The Routine model, filled only with what the merchant already wrote. Whatever is unknown stays empty for them to complete. */
export function routineFrom(product: Product, shop: Pick<Storefront, "deliveryNote" | "returnsNote"> | null, language: PageLanguage, earlier?: { title: string; headline: string; benefits: string[]; faq: Faq[] }): Block[] {
  const fr = language === "fr";
  const first = product.description.split(/\n|(?<=[.!?])\s/)[0]?.trim() ?? "";
  const answers: BlockItem[] = [
    ...(shop?.deliveryNote ? [{ title: fr ? "Quand vais-je recevoir ma commande ?" : "When will I receive my order?", text: shop.deliveryNote.slice(0, 600) }] : []),
    ...(shop?.returnsNote ? [{ title: fr ? "Et si le produit ne convient pas ?" : "What if the product is not right?", text: shop.returnsNote.slice(0, 600) }] : []),
  ];
  return [
    block("hero", { title: (earlier?.title || product.name).slice(0, 120), text: (earlier?.headline || first).slice(0, 160), photo: product.images[0]?.id }),
    block("benefits", { items: (earlier?.benefits ?? product.benefits).slice(0, 6).map(split) }),
    block("steps", { items: [0, 1, 2].map((i) => ({ title: "", text: "", photo: product.images[i]?.id })) }),
    block("variants"), block("offers"), block("form"),
    block("faq", { items: earlier?.faq.length ? earlier.faq.slice(0, 8).map((f) => ({ title: f.q, text: f.a })) : answers }),
  ];
}

/** Why the page cannot go online yet. The database applies the same rules. */
export function landingProblems(blocks: Block[], state: { storeId: string | null; shop: Pick<Storefront, "status"> | null; onSale: boolean }): string[] {
  const open = (t: BlockType) => blocks.some((b) => b.type === t && !b.hidden);
  return [
    ...(!state.storeId ? ["Choose a store before publishing, so its orders are filed under it. You can create one under My Stores."] : []),
    ...(state.storeId && state.shop?.status !== "published" ? ["Publish this store's sales site first: the page uses its prices, offers and delivery."] : []),
    ...(state.storeId && !state.onSale ? ["Put this product on show in the store's sales site, with a price."] : []),
    ...(!open("form") ? ["Show the order form."] : []),
    ...(!open("hero") || blocks.some((b) => b.type === "hero" && isEmpty(b)) ? ["Give the page a title."] : []),
  ];
}

/** The product as buyers of this shop will see it, for a preview before anything is saved. */
export function previewProduct(product: Product, variants: Variant[], base: number, pricing: Pricing, currency: string, soldOut: boolean): ShopProduct {
  const tiers = pricing.quantity?.on ? pricing.quantity.tiers : [];
  const offers = (price: number): QuantityOffer[] => tiers.map((t) => { const total = offerPrice(t, base * t.quantity, price * t.quantity, pricing.rounding ?? 0, currency); return { quantity: t.quantity, total, saved: price * t.quantity - total }; }).filter((o) => o.total > 0 && o.saved > 0).sort((a, b) => a.quantity - b.quantity);
  const list = variants.map((v) => { const price = variantPrice(pricing, v.id, product.currency === currency ? v.price : null, base, currency); const at = product.images.findIndex((i) => i.id === v.imageId); return { id: v.id, color: v.color, size: v.size, model: v.model, price, compareAtPrice: null, soldOut: !v.available || v.stock === 0, stock: v.stock, photo: at < 0 ? null : at, offers: offers(price) }; });
  return {
    id: product.id, slug: product.slug, name: product.name, category: product.category, price: list.length ? Math.min(...list.map((v) => v.price)) : base, compareAtPrice: null, soldOut, image: product.images[0]?.url ?? "",
    description: product.description, benefits: product.benefits, features: product.features, images: product.images.map((i) => i.url), photos: product.images.map((i) => ({ s: i.url, l: i.url })),
    variants: list, labels: product.optionLabels, stock: product.stock ?? null, offers: list.length ? [] : offers(base),
  };
}
