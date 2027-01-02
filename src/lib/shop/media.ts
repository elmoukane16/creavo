/** Keeps the public photo copies of a shop equal to what its buyers can see. Runs in the merchant's browser. */
import type { Product } from "@/lib/products/types";
import { browserClient } from "@/lib/supabase/client";
import { hiddenReason, mediaPlan, type ShopEntry, type ShopMedia } from "./builder";
import { edgeOf } from "./edge";
import { STORE_MEDIA, STORE_VIDEOS } from "./links";
import { listEntries, saveEntries } from "./repository";

const files = () => browserClient().storage.from(STORE_MEDIA);
const YEAR = "31536000";

/** A smaller copy of a photo. WebP where the browser can write it, otherwise JPEG on white. */
export async function resize(url: string, side: number, quality = 0.78): Promise<Blob> {
  // Read as a file first: drawing a photo straight from another address would lock the canvas.
  const source = await fetch(url);
  if (!source.ok) throw new Error("A photo could not be read.");
  const img = await createImageBitmap(await source.blob());
  const scale = Math.min(1, side / Math.max(img.width, img.height));
  const draw = (type: string) => {
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    const ctx = canvas.getContext("2d")!;
    if (type === "image/jpeg") { ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, canvas.width, canvas.height); }
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
  };
  const webp = await draw("image/webp");
  const blob = webp?.type === "image/webp" ? webp : await draw("image/jpeg");
  img.close();
  if (!blob) throw new Error("A photo could not be prepared.");
  return blob;
}

export async function uploadPublic(path: string, blob: Blob): Promise<string> {
  const full = `${path}.${blob.type === "image/webp" ? "webp" : blob.type === "image/png" ? "png" : "jpg"}`;
  const { error } = await files().upload(full, blob, { contentType: blob.type, cacheControl: YEAR, upsert: true });
  if (error) throw new Error("A photo could not be uploaded.");
  return full;
}

export async function uploadVideo(path: string, file: File): Promise<string> {
  const full = `${path}.${file.type === "image/gif" ? "gif" : file.type === "video/webm" ? "webm" : "mp4"}`;
  const { error } = await browserClient().storage.from(STORE_VIDEOS).upload(full, file, { contentType: file.type, cacheControl: YEAR });
  if (error) throw new Error("The video could not be uploaded.");
  return full;
}

export async function removePublic(paths: string[]) {
  const own = paths.filter(Boolean), video = (p: string) => /\.(mp4|webm|gif)$/.test(p), photos = own.filter((p) => !video(p)), videos = own.filter(video);
  if (photos.length) await files().remove(photos);
  if (videos.length) await browserClient().storage.from(STORE_VIDEOS).remove(videos);
}

export const mediaPaths = (media: ShopMedia[]) => media.flatMap((m) => [m.s, m.l]);

export async function currentUserId() {
  const { data: { user } } = await browserClient().auth.getUser();
  if (!user) throw new Error("Your session has ended. Please sign in again.");
  return user.id;
}

/** Brings one product's copies up to date and returns its entry as saved. */
export async function syncEntry(entry: ShopEntry, product: Product, shop: { published: boolean; currency: string }): Promise<ShopEntry> {
  const plan = mediaPlan(entry, product, shop.published && !hiddenReason(product, entry, shop.currency));
  if (!plan.changed) return entry;
  const made: ShopMedia[] = [];
  try {
    const folder = plan.make.length ? `${await currentUserId()}/${entry.storeId}/${product.id}` : "";
    for (const image of plan.make) {
      const [s, l] = await Promise.all([resize(image.url, 480), resize(image.url, 1080)]);
      const [small, large] = await Promise.all([uploadPublic(`${folder}/${image.id}-s`, s), uploadPublic(`${folder}/${image.id}-l`, l)]);
      made.push({ id: image.id, s: small, l: large, ...(await edgeOf(s).catch(() => ({}))) });
    }
    const all = [...plan.kept, ...made];
    const next = { ...entry, media: product.images.flatMap((i) => all.find((m) => m.id === i.id) ?? []) };
    await saveEntries([next]);
    // Files go only once nothing refers to them any more.
    await removePublic(mediaPaths(plan.drop)).catch(() => undefined);
    return next;
  } catch (e) {
    await removePublic(mediaPaths(made)).catch(() => undefined);
    throw e;
  }
}

/** Puts a product at the end of a shop. One that is already there keeps its settings. */
export async function addToShop(storeId: string, product: Product) {
  const entries = await listEntries({ storeId });
  if (!entries.some((e) => e.productId === product.id)) {
    await saveEntries([{ storeId, productId: product.id, visible: true, featured: false, soldOut: false, position: Math.max(0, ...entries.map((e) => e.position + 1)), media: [] }]);
  }
  await syncProduct(product);
}

/** After a product changed: every published shop that sells it gets its new photos, or stops showing them. */
export async function syncProduct(product: Product) {
  const entries = await listEntries({ productId: product.id });
  if (!entries.length) return;
  const { data, error } = await browserClient().from("storefronts").select("store_id,status");
  const { data: stores, error: failed } = await browserClient().from("stores").select("id,currency");
  if (error || failed) throw new Error("Could not update the shop's photos.");
  for (const entry of entries) {
    await syncEntry(entry, product, {
      published: data.some((s) => s.store_id === entry.storeId && s.status === "published"),
      currency: stores.find((s) => s.id === entry.storeId)?.currency ?? "",
    });
  }
}
