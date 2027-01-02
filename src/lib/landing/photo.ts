import { currentUserId, uploadPublic } from "@/lib/shop/media";
import type { Cut } from "./blocks";
import { cutOut } from "./cutout";
import { dotOf } from "@/lib/shop/choices";
import { readScene, type Scene } from "./scene";
import { detectColor, NEUTRAL, paletteOf, type Detected, type Mood, type Palette } from "./palette";

async function pixels(url: string, side: number) {
  const source = await fetch(url);
  if (!source.ok) throw new Error("A photo could not be read.");
  const img = await createImageBitmap(await source.blob()), scale = Math.min(1, side / Math.max(img.width, img.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(img.width * scale)); canvas.height = Math.max(1, Math.round(img.height * scale));
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  img.close();
  return { canvas, ctx, image: ctx.getImageData(0, 0, canvas.width, canvas.height) };
}
export interface PhotoRead extends Detected { scene: Scene }
/** The product's colour and the kind of photo, read on this device. Several versions side by side: one colour each, and none decides alone. */
export async function readPhoto(url: string): Promise<PhotoRead> {
  const { image } = await pixels(url, 220), scene = readScene(image.data, image.width, image.height), small = (await pixels(url, 110)).image, seen = detectColor(small.data, small.width, small.height);
  return scene.kind === "versions" ? { kind: "many", color: scene.colors[0], found: scene.colors, scene } : { ...seen, scene };
}
/** A product of several colours starts neutral: the merchant chooses, nothing is imposed. */
export const startColor = (d: Detected) => (d.kind === "many" ? NEUTRAL : d.color);

/** The page's colours for each colour of the product, from that colour's own photo, or from its name. */
export async function colorsByChoice(variants: { color: string; url?: string }[], mood: Mood): Promise<NonNullable<Palette["byColor"]>> {
  const sets: NonNullable<Palette["byColor"]> = {};
  for (const name of new Set(variants.map((v) => v.color).filter(Boolean))) {
    const url = variants.find((v) => v.color === name)?.url, seen = url ? await readPhoto(url).catch(() => null) : null;
    // Its name is surer than a photo full of other colours.
    const color = dotOf(name) ?? (seen && seen.kind !== "neutral" ? seen.color : seen?.color);
    if (color) sets[name] = paletteOf(color, mood);
  }
  return sets;
}

/** The photo without its plain background, saved beside the shop's photos. Null when the background is too busy: it then keeps a frame. */
export async function cutPhoto(url: string, pageId: string, photoId: string): Promise<Cut | null> {
  const { canvas, ctx, image } = await pixels(url, 1000);
  // Several things, or a hand and clothes behind: the photo stays whole.
  const small = (await pixels(url, 220)).image;
  if (readScene(small.data, small.width, small.height).kind !== "one") return null;
  const shape = cutOut(image.data, image.width, image.height);
  if (!shape) return null;
  ctx.putImageData(image, 0, 0);
  const write = (type: string) => new Promise<Blob | null>((r) => canvas.toBlob(r, type, 0.86));
  const webp = await write("image/webp"), blob = webp?.type === "image/webp" ? webp : await write("image/png");
  if (!blob || blob.size > 1_000_000) return null;
  const path = await uploadPublic(`${await currentUserId()}/landing/${pageId}/cut-${photoId.slice(0, 40).replace(/[^A-Za-z0-9_-]/g, "")}-${crypto.randomUUID().slice(0, 6)}`, blob);
  return { ...shape, path };
}
