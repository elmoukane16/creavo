import type { ProductImage } from "@/lib/products/types";
import { CONSENT_VERSION } from "./consent";
import type { ProductProfile } from "./profile";
import { MAX_ANALYSIS_IMAGES } from "./request";

const MAX_SIDE = 1024;

/** A smaller JPEG copy for analysis. Redrawing also drops hidden data such as where the photo was taken. */
export async function toJpeg(image: Pick<ProductImage, "url" | "name">): Promise<string> {
  const img = new Image();
  img.src = image.url;
  await img.decode().catch(() => { throw new Error(`${image.name}: the photo could not be read.`); });
  const scale = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error(`${image.name}: the photo could not be read.`);
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.8).split(",")[1];
}

export async function analysisAvailable(): Promise<boolean> {
  const res = await fetch("/api/launch/status", { cache: "no-store" });
  return res.ok && ((await res.json()) as { configured?: boolean }).configured === true;
}

/** Call only after the merchant ticked the consent box. The server checks it again. */
export async function analyze(input: { images: ProductImage[]; country: string; language: string; notes: string }): Promise<ProductProfile> {
  const images = await Promise.all(input.images.slice(0, MAX_ANALYSIS_IMAGES).map(toJpeg));
  const res = await fetch("/api/launch/analyze", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ consent: CONSENT_VERSION, images, country: input.country, language: input.language, notes: input.notes }),
  });
  const body = (await res.json().catch(() => null)) as { profile?: ProductProfile; message?: string } | null;
  if (!res.ok || !body?.profile) throw new Error(body?.message ?? "The analysis did not finish. Try again, or fill in the details by hand.");
  return body.profile;
}
