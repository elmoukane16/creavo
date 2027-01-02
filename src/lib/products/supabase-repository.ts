import { browserClient } from "@/lib/supabase/client";
import { listEntries } from "@/lib/shop/repository";
import { mediaPaths, removePublic, syncProduct } from "@/lib/shop/media";
import { deleteByIndex, openDb, type StoreName } from "@/lib/db/local-db";
import type { ProductRepository } from "./repository";
import { uniqueSlug } from "./slug";
import type { Product, ProductImage, ProductInput } from "./types";

const BUCKET = "product-images";
const LINK_SECONDS = 60 * 60;

type StoredImage = Omit<ProductImage, "url" | "path"> & { path?: string; url?: string };

interface Row {
  id: string; owner_id: string; name: string; slug: string; description: string; images: StoredImage[];
  price: number; compare_at_price: number | null; currency: string; features: string[]; benefits: string[];
  category: string; sku: string | null; target_country: string; target_language: string; target_audience: string;
  marketing_tone: string; status: Product["status"]; is_demo: boolean; created_at: string; updated_at: string;
  /** Missing until migration 0018. */
  stock?: number | null; option_labels?: Product["optionLabels"];
}

type Client = ReturnType<typeof browserClient>;

async function userId(db: Client) {
  const { data: { user } } = await db.auth.getUser();
  if (!user) throw new Error("Your session has ended. Please sign in again.");
  return user.id;
}

/** Turns stored rows into products, giving each private image a temporary link. */
async function toProducts(db: Client, rows: Row[]): Promise<Product[]> {
  const paths = rows.flatMap((r) => r.images.flatMap((i) => (i.path ? [i.path] : [])));
  const links = new Map<string, string>();
  if (paths.length) {
    const { data, error } = await db.storage.from(BUCKET).createSignedUrls(paths, LINK_SECONDS);
    if (error) throw new Error("Could not load product images.");
    data.forEach((d) => d.path && d.signedUrl && links.set(d.path, d.signedUrl));
  }
  return rows.map((r) => ({
    id: r.id, ownerId: r.owner_id, name: r.name, slug: r.slug, description: r.description,
    images: r.images.map((i) => ({ ...i, url: (i.path && links.get(i.path)) || i.url || "" })),
    price: Number(r.price), compareAtPrice: r.compare_at_price === null ? null : Number(r.compare_at_price),
    currency: r.currency, features: r.features, benefits: r.benefits, category: r.category, sku: r.sku ?? "",
    targetCountry: r.target_country, targetLanguage: r.target_language, targetAudience: r.target_audience,
    marketingTone: r.marketing_tone, status: r.status, isDemo: r.is_demo, createdAt: r.created_at, updatedAt: r.updated_at,
    ...(r.stock != null && { stock: r.stock }), ...(r.option_labels && Object.keys(r.option_labels).length > 0 && { optionLabels: r.option_labels }),
  }));
}

/** Uploads images that are still in the browser (data URLs) into the user's own folder. */
async function storeImages(db: Client, folder: string, images: ProductImage[], uploaded: string[]): Promise<StoredImage[]> {
  const stored: StoredImage[] = [];
  for (const { url, path, ...image } of images) {
    if (path) stored.push({ ...image, path });
    else if (url.startsWith("data:")) {
      const blob = await (await fetch(url)).blob();
      const target = `${folder}/${image.id}.${blob.type === "image/png" ? "png" : "webp"}`;
      const { error } = await db.storage.from(BUCKET).upload(target, blob, { contentType: blob.type, upsert: true });
      if (error) throw new Error(`${image.name}: upload failed.`);
      uploaded.push(target);
      stored.push({ ...image, path: target });
    } else stored.push({ ...image, url }); // bundled sample artwork
  }
  return stored;
}

async function categoryId(db: Client, uid: string, name: string): Promise<string | null> {
  if (!name) return null;
  const { data, error } = await db.from("categories").upsert({ user_id: uid, name }, { onConflict: "user_id,name" }).select("id").single();
  if (error) throw new Error("Could not save the category.");
  return data.id as string;
}

const columns = async (db: Client, uid: string, input: ProductInput) => ({
  name: input.name, description: input.description, price: input.price, compare_at_price: input.compareAtPrice,
  currency: input.currency, features: input.features, benefits: input.benefits, category: input.category,
  category_id: await categoryId(db, uid, input.category), sku: input.sku?.trim() || null,
  target_country: input.targetCountry, target_language: input.targetLanguage, target_audience: input.targetAudience,
  marketing_tone: input.marketingTone, status: input.status,
});

export class SupabaseProductRepository implements ProductRepository {
  readonly mode = "supabase" as const;

  async list() {
    const db = browserClient();
    // Row Level Security returns only the signed-in user's rows.
    const { data, error } = await db.from("products").select("*").order("updated_at", { ascending: false });
    if (error) throw new Error("Could not load your products.");
    return toProducts(db, data as Row[]);
  }

  async get(id: string) {
    const db = browserClient();
    const { data, error } = await db.from("products").select("*").eq("id", id).maybeSingle();
    // A malformed id (such as an old browser-only one) is simply not found.
    if (error && error.code !== "22P02") throw new Error("Could not load the product.");
    return data ? (await toProducts(db, [data as Row]))[0] : null;
  }

  async create(input: ProductInput, _ownerId?: string, extra: { id?: string; isDemo?: boolean; localId?: string } = {}) {
    const db = browserClient();
    const uid = await userId(db);
    const id = extra.id ?? crypto.randomUUID();
    const uploaded: string[] = [];
    try {
      const { data: slugs } = await db.from("products").select("slug");
      const { data, error } = await db.from("products").insert({
        ...(await columns(db, uid, input)), id, owner_id: uid,
        slug: uniqueSlug(input.name, new Set((slugs ?? []).map((s) => s.slug as string))),
        images: await storeImages(db, `${uid}/${id}`, input.images, uploaded),
        is_demo: extra.isDemo ?? false, local_id: extra.localId ?? null,
      }).select("*").single();
      if (error) throw new Error("Could not save the product.");
      return (await toProducts(db, [data as Row]))[0];
    } catch (e) {
      if (uploaded.length) await db.storage.from(BUCKET).remove(uploaded);
      throw e;
    }
  }

  async update(id: string, input: ProductInput) {
    const db = browserClient();
    const uid = await userId(db);
    const { data: current } = await db.from("products").select("name,slug,images").eq("id", id).maybeSingle();
    if (!current) throw new Error("Product not found.");
    let slug = current.slug as string;
    if (input.name !== current.name) {
      const { data: slugs } = await db.from("products").select("slug").neq("id", id);
      slug = uniqueSlug(input.name, new Set((slugs ?? []).map((s) => s.slug as string)));
    }
    const images = await storeImages(db, `${uid}/${id}`, input.images, []);
    const { data, error } = await db.from("products").update({ ...(await columns(db, uid, input)), slug, images }).eq("id", id).select("*").single();
    if (error) throw new Error("Could not save the product.");
    // Delete replaced files only after the row no longer refers to them.
    const kept = new Set(images.map((i) => i.path));
    const dropped = (current.images as StoredImage[]).flatMap((i) => (i.path && !kept.has(i.path) ? [i.path] : []));
    if (dropped.length) await db.storage.from(BUCKET).remove(dropped);
    const product = (await toProducts(db, [data as Row]))[0];
    // The product is saved either way. The shop builder shows when a shop's photos are out of date.
    await syncProduct(product).catch(() => undefined);
    return product;
  }

  async remove(id: string) {
    const db = browserClient();
    const shown = await listEntries({ productId: id }).catch(() => []);
    const { data, error } = await db.from("products").delete().eq("id", id).select("images").maybeSingle();
    if (error || !data) throw new Error("Could not delete the product.");
    const paths = (data.images as StoredImage[]).flatMap((i) => (i.path ? [i.path] : []));
    if (paths.length) await db.storage.from(BUCKET).remove(paths);
    await removePublic(shown.flatMap((e) => mediaPaths(e.media))).catch(() => undefined);

    // Studio work for this product still lives in the browser.
    const local = await openDb();
    const related: StoreName[] = ["assets", "ugc_projects", "ugc_scripts", "video_jobs", "video_projects"];
    await new Promise<void>((resolve, reject) => {
      const tx = local.transaction(related, "readwrite");
      deleteByIndex(tx, related, "productId", id);
      tx.oncomplete = () => { local.close(); resolve(); };
      tx.onerror = tx.onabort = () => { local.close(); reject(tx.error); };
    });
  }

}
