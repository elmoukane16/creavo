import type { ProductImage } from "./types";

export const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const MAX_FILE_BYTES = 25 * 1024 * 1024;
export { MAX_IMAGES } from "./limits";
const MAX_DIMENSION = 1600;

export function validateFile(file: File): string | null {
  if (!ACCEPTED_TYPES.includes(file.type)) return `${file.name}: only JPG, PNG and WEBP images are supported.`;
  if (file.size > MAX_FILE_BYTES) return `${file.name}: file is larger than 25 MB.`;
  return null;
}

const asUrl = (blob: Blob) => new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result as string); r.onerror = () => no(new Error("A photo could not be read.")); r.readAsDataURL(blob); });
/** Decoded away from the page where the browser can, and turned the way the phone was held. */
async function open(file: File): Promise<{ picture: CanvasImageSource; width: number; height: number; close: () => void }> {
  try { const b = await createImageBitmap(file, { imageOrientation: "from-image" }); return { picture: b, width: b.width, height: b.height, close: () => b.close() }; } catch { /* an older browser: through an image element */ }
  const url = URL.createObjectURL(file), img = new Image(), ready = new Promise<void>((ok, no) => { img.onload = () => ok(); img.onerror = () => no(new Error(`${file.name}: not a valid image.`)); });
  img.src = url;
  try { await ready; } catch (e) { URL.revokeObjectURL(url); throw e; }
  return { picture: img, width: img.naturalWidth, height: img.naturalHeight, close: () => URL.revokeObjectURL(url) };
}

/**
 * Reduces a photo to at most 1600px before anything is sent. It is drawn again from its pixels alone, so the place, the date and the
 * phone's name written inside the file by the camera never leave the device.
 */
export async function processImage(file: File, onProgress: (p: number) => void): Promise<ProductImage> {
  onProgress(10);
  const { picture, width, height, close } = await open(file);
  onProgress(60);
  const scale = Math.min(1, MAX_DIMENSION / Math.max(width, height)), canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * scale)); canvas.height = Math.max(1, Math.round(height * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error(`${file.name}: could not process image.`);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(picture, 0, 0, canvas.width, canvas.height);
  close();
  const write = (type: string) => new Promise<Blob | null>((ok) => canvas.toBlob(ok, type, 0.85));
  const webp = await write("image/webp"), blob = webp?.type === "image/webp" ? webp : await write("image/jpeg");
  if (!blob) throw new Error(`${file.name}: could not process image.`);
  onProgress(90);
  const url = await asUrl(blob);
  onProgress(100);
  return { id: `img_${crypto.randomUUID().replace(/-/g, "").slice(0, 12)}`, name: file.name, url, size: blob.size, type: blob.type };
}
