/**
 * Saves an approved launch: the product, its draft landing page and its marketing copy.
 * Every record has its id before the first attempt, so trying again completes the launch instead of repeating it.
 */
import type { AssetRepository } from "../assets/repository";
import type { AssetInput } from "../assets/types";
import { MAX_IMAGES } from "../products/limits.ts";
import type { ProductRepository } from "../products/repository";
import type { Product, ProductImage, ProductInput } from "../products/types";
import { draftFrom } from "../storefront/draft.ts";
import type { Faq, LandingPage } from "../storefront/types";

export interface LaunchPlan {
  input: ProductInput;
  /** Set when the merchant chose to update a product that already exists. */
  updateId: string | null;
  storeId: string | null;
  page: { headline: string; faq: Faq[] };
  assets: Omit<AssetInput, "productId">[];
  /** The online shop to add the product to, if the merchant ticked it. */
  shopStoreId?: string | null;
}

export interface LaunchProgress {
  productId: string;
  pageId: string;
  assetIds: string[];
  product: Product | null;
  page: LandingPage | null;
  savedAssets: Set<string>;
  inShop?: boolean;
}

export const newProgress = (id: () => string = () => crypto.randomUUID()): LaunchProgress => ({
  productId: id(), pageId: id(), assetIds: Array.from({ length: 12 }, id), product: null, page: null, savedAssets: new Set(),
});

export interface LaunchDeps {
  products: Pick<ProductRepository, "get" | "create" | "update">;
  assets: Pick<AssetRepository, "add">;
  savePage: (page: LandingPage) => Promise<void>;
  ownerId: string;
  /** Adding a product that is already in the shop changes nothing. */
  addToShop?: (storeId: string, product: Product) => Promise<void>;
}

/** Everything already on the product stays; new photos are added while there is room. */
export function mergeImages(current: ProductImage[], added: ProductImage[]): ProductImage[] {
  const fresh = added.filter((a) => !current.some((c) => c.id === a.id || (c.name === a.name && c.size === a.size)));
  return [...current, ...fresh].slice(0, Math.max(MAX_IMAGES, current.length));
}

async function saveProduct({ input, updateId }: LaunchPlan, progress: LaunchProgress, { products, ownerId }: LaunchDeps) {
  if (updateId) {
    const current = await products.get(updateId);
    if (!current) throw new Error("The product you chose to update no longer exists. Go back and choose again.");
    // Whatever was left blank keeps what the product already says.
    const keepOld = current.compareAtPrice !== null && current.currency === input.currency && current.compareAtPrice > input.price;
    return products.update(updateId, {
      ...input,
      images: mergeImages(current.images, input.images),
      description: input.description || current.description,
      features: input.features.length ? input.features : current.features,
      benefits: input.benefits.length ? input.benefits : current.benefits,
      sku: input.sku || current.sku,
      compareAtPrice: input.compareAtPrice ?? (keepOld ? current.compareAtPrice : null),
    });
  }
  // An earlier attempt may have been saved even though its answer never arrived.
  const existing = await products.get(progress.productId);
  return existing ? products.update(existing.id, input) : products.create(input, ownerId, { id: progress.productId });
}

/** Throws when the product cannot be saved. Later problems are returned, because the product is already safe. */
export async function saveLaunch(plan: LaunchPlan, progress: LaunchProgress, deps: LaunchDeps): Promise<string[]> {
  progress.product ??= await saveProduct(plan, progress, deps);
  const product = progress.product;
  const problems: string[] = [];
  const reason = (e: unknown) => (e instanceof Error ? e.message : "Unknown problem.");

  if (!progress.page) {
    const page = draftFrom(product, plan.storeId, { id: progress.pageId, ...plan.page });
    try {
      await deps.savePage(page);
      progress.page = page;
    } catch (e) {
      problems.push(`Landing page: ${reason(e)}`);
    }
  }

  if (plan.shopStoreId && deps.addToShop && !progress.inShop) {
    try {
      await deps.addToShop(plan.shopStoreId, product);
      progress.inShop = true;
    } catch (e) {
      problems.push(`Online shop: ${reason(e)}`);
    }
  }

  const assets: Omit<AssetInput, "productId">[] = [
    ...(progress.page ? [{ kind: "landing-page", source: "product-launch", title: progress.page.title, status: "completed", url: `/landing-pages/${progress.page.id}`, language: progress.page.language } as const] : []),
    ...plan.assets,
  ];
  // The page keeps the first id, so the others do not shift between a failed and a successful attempt.
  const offset = progress.page ? 0 : 1;
  for (const [i, asset] of assets.entries()) {
    const id = progress.assetIds[i + offset];
    if (progress.savedAssets.has(id)) continue;
    try {
      await deps.assets.add({ ...asset, productId: product.id }, id);
      progress.savedAssets.add(id);
    } catch (e) {
      problems.push(`${asset.title}: ${reason(e)}`);
    }
  }
  return problems;
}
