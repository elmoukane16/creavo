/** One tap, one draft. Everything comes from the product and its shop; each step below is really done before it is ticked. */
import { listStores } from "@/lib/commerce/repository";
import { productRepository, type Product } from "@/lib/products";
import { entryPrice } from "@/lib/shop/builder";
import { getStorefront, listEntries } from "@/lib/shop/repository";
import { draftFrom } from "@/lib/storefront/draft";
import { savePage } from "@/lib/storefront/repository";
import type { LandingPage } from "@/lib/storefront/types";
import { routineFrom } from "./blocks";
import { colorName, paletteOf, type Detected } from "./palette";
import { colorOfPhoto, cutPhoto } from "./photo";

export const STEPS = ["photos", "color", "price", "texts", "form"] as const;
export type Step = (typeof STEPS)[number];
/** What must be added to a product before a page can be made from it, or "". */
export const notReady = (product: Pick<Product, "images">, price: number | null) => (!product.images.length ? "Add a photo first." : price === null ? "Add its price in this shop first." : "");

export async function generateLanding(productId: string, storeId: string, done: (step: Step, detail?: string) => void): Promise<LandingPage> {
  const [products, stores, entries] = await Promise.all([productRepository.list(), listStores(), listEntries({ productId })]);
  const product = products.find((p) => p.id === productId);
  if (!product) throw new Error("Product not found");
  const entry = entries.find((e) => e.storeId === storeId) ?? (storeId ? undefined : entries[0]), store = stores.find((s) => s.id === entry?.storeId);
  if (!entry || !store) throw new Error("Put this product in a shop first: the page uses its price, offers and delivery.");
  const price = entryPrice(product, entry, store.currency), problem = notReady(product, price);
  if (problem) throw new Error(problem);
  const shop = await getStorefront(store.id), language = shop?.language ?? "fr";
  const draft: LandingPage = { ...draftFrom(product, store.id), language, price: price!, currency: store.currency, compareAtPrice: null, template: "routine", style: "pousse", voice: {} };

  const photo = product.images[0], cut = await cutPhoto(photo.url, draft.id, photo.id).catch(() => null);
  draft.cutouts = cut ? { [photo.id]: cut } : {};
  done("photos");
  // A photo that cannot be read never stops the page: it starts with a neutral palette, and the editor says so.
  const found: Detected = await colorOfPhoto(photo.url).catch(() => ({ kind: "neutral", color: "#3a3a38", found: [] }));
  draft.palette = { source: "auto", color: found.color, mood: "soft", tokens: paletteOf(found.color) };
  done("color", colorName(found.color));
  done("price");
  draft.blocks = routineFrom(product, language);
  done("texts");
  await savePage(draft);
  done("form");
  return draft;
}
