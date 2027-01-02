/** One tap, one draft. Everything comes from the product and its shop; each step below is really done before it is ticked. */
import { listStores } from "@/lib/commerce/repository";
import { productRepository, type Product } from "@/lib/products";
import { entryPrice } from "@/lib/shop/builder";
import { getStorefront, listEntries } from "@/lib/shop/repository";
import { draftFrom } from "@/lib/storefront/draft";
import { savePage } from "@/lib/storefront/repository";
import type { LandingPage } from "@/lib/storefront/types";
import { allVariants } from "@/lib/products/variants-repository";
import type { ThemeId } from "@/lib/themes/registry";
import { blocksFor, choiceOf, type Model } from "./blocks";
import { colorName, NEUTRAL, paletteOf, type Detected } from "./palette";
import { colorsByChoice, cutPhoto, readPhoto, startColor } from "./photo";

export const STEPS = ["photos", "color", "price", "texts", "form"] as const;
export type Step = (typeof STEPS)[number];
/** What must be added to a product before a page can be made from it, or "". */
export const notReady = (product: Pick<Product, "images">, price: number | null) => (!product.images.length ? "Add a photo first." : price === null ? "Add its price in this shop first." : "");

export async function generateLanding(productId: string, storeId: string, { model, style }: { model: Model; style: ThemeId }, done: (step: Step, detail?: string) => void): Promise<LandingPage> {
  const [products, stores, entries, every] = await Promise.all([productRepository.list(), listStores(), listEntries({ productId }), allVariants()]);
  const product = products.find((p) => p.id === productId);
  if (!product) throw new Error("Product not found");
  const entry = entries.find((e) => e.storeId === storeId) ?? (storeId ? undefined : entries[0]), store = stores.find((s) => s.id === entry?.storeId);
  if (!entry || !store) throw new Error("Put this product in a shop first: the page uses its price, offers and delivery.");
  const price = entryPrice(product, entry, store.currency), problem = notReady(product, price);
  if (problem) throw new Error(problem);
  const shop = await getStorefront(store.id), language = shop?.language ?? "fr";
  const draft: LandingPage = { ...draftFrom(product, store.id), language, price: price!, currency: store.currency, compareAtPrice: null, template: model, style, voice: {} };
  const variants = every.get(productId) ?? [], choice = model === "choix" ? choiceOf(variants) : null;

  // The main photo, and with Choice the photo of each version too.
  const photo = product.images[0], shown = [photo, ...(choice?.values ?? []).map((x) => product.images.find((i) => i.id === variants.find((v) => v[choice!.axis] === x)?.imageId))].filter((i) => !!i);
  draft.cutouts = {};
  for (const i of [...new Set(shown)].slice(0, 7)) { const cut = await cutPhoto(i.url, draft.id, i.id).catch(() => null); if (cut) draft.cutouts[i.id] = cut; }
  done("photos");
  // A photo that cannot be read never stops the page: it starts with a neutral palette, and the editor says so.
  const found: Detected = await readPhoto(photo.url).catch(() => ({ kind: "neutral", color: NEUTRAL, found: [] })), color = startColor(found);
  draft.palette = { source: "auto", color, mood: "soft", tokens: paletteOf(color) };
  if (choice?.axis === "color") draft.palette.byColor = await colorsByChoice(variants.map((v) => ({ color: v.color, url: product.images.find((i) => i.id === v.imageId)?.url })), "soft");
  done("color", found.kind === "many" ? "several, you choose" : colorName(color));
  done("price");
  draft.blocks = blocksFor(model, product, language, {}, choice?.values);
  done("texts");
  await savePage(draft);
  done("form");
  return draft;
}
