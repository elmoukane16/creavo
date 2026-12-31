import type { ProductImage } from "./types";

export const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const MAX_FILE_BYTES = 8 * 1024 * 1024;
export { MAX_IMAGES } from "./limits";
const MAX_DIMENSION = 1600;

export function validateFile(file: File): string | null {
  if (!ACCEPTED_TYPES.includes(file.type)) return `${file.name}: only JPG, PNG and WEBP images are supported.`;
  if (file.size > MAX_FILE_BYTES) return `${file.name}: file is larger than 8 MB.`;
  return null;
}

function readFile(file: File, onProgress: (p: number) => void): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onprogress = (e) => e.lengthComputable && onProgress((e.loaded / e.total) * 70);
    r.onload = () => resolve(r.result as string);
    r.onerror = () => reject(new Error(`${file.name}: could not read file.`));
    r.readAsDataURL(file);
  });
}

function loadImage(src: string, name: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`${name}: not a valid image.`));
    img.src = src;
  });
}

/**
 * Reads a file, downscales it to at most 1600px and re-encodes it so it fits in local storage.
 * With Supabase Storage, replace this with an upload that returns the object path.
 */
export async function processImage(file: File, onProgress: (p: number) => void): Promise<ProductImage> {
  const dataUrl = await readFile(file, onProgress);
  const img = await loadImage(dataUrl, file.name);
  onProgress(85);
  const scale = Math.min(1, MAX_DIMENSION / Math.max(img.naturalWidth, img.naturalHeight));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.naturalWidth * scale);
  canvas.height = Math.round(img.naturalHeight * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error(`${file.name}: could not process image.`);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const url = canvas.toDataURL("image/webp", 0.85);
  onProgress(100);
  return {
    id: `img_${crypto.randomUUID().replace(/-/g, "").slice(0, 12)}`,
    name: file.name,
    url,
    size: Math.round((url.length * 3) / 4),
    type: url.startsWith("data:image/webp") ? "image/webp" : "image/png",
  };
}