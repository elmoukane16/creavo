/** The merchant's browser talking to our own server about one page. */
import { CONSENT_VERSION } from "@/lib/launch/consent";
import { toJpeg } from "@/lib/launch/client";
import type { Product } from "@/lib/products";
import { variantLabel, type Variant } from "@/lib/products/variants";
import { currentUserId, resize, uploadPublic } from "@/lib/shop/media";
import type { LandingPage } from "@/lib/storefront/types";
import type { Credit, StockPhoto } from "./stock";
import type { Proposal } from "./writer";

export interface WriterStatus { /** False while STORAVID has no key for the AI: nothing about it is then shown. */ ready: boolean; open: boolean; service: string; photos: boolean; limit: number; /** Null for an account without a daily limit. */ left: number | null }
export async function writerStatus(country: string): Promise<WriterStatus> {
  const closed = { ready: false, open: false, service: "", photos: false, limit: 0, left: 0 };
  try { const res = await fetch(`/api/landing/status?country=${encodeURIComponent(country)}`, { cache: "no-store" }); return res.ok ? await res.json() as WriterStatus : closed; } catch { return closed; }
}
/** Why the AI did not write, in words for the merchant. The page exists either way. */
export class WriterClosed extends Error {}
export async function askWriter(page: LandingPage, product: Product, variants: Variant[], price: string, country: string): Promise<Proposal> {
  const photo = product.images[0]?.url ? await toJpeg(product.images[0]).catch(() => "") : "";
  let res: Response, body: { proposal?: Proposal; error?: string } | null;
  try {
    res = await fetch("/api/landing/write", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ consent: CONSENT_VERSION, country, name: product.name, description: product.description, category: product.category, price, variants: variants.map(variantLabel), language: page.language, tu: !!page.voice?.tu, photo }) });
    body = await res.json().catch(() => null);
  } catch { throw new WriterClosed("The AI does not answer right now. Your page is made with our model sentences."); }
  if (res.ok && body?.proposal) return body.proposal;
  throw new WriterClosed(body?.error === "daily_limit" ? "You have used your AI pages for today. This one is made with our model sentences."
    : res.status === 429 ? "The free AI has reached its limit for today. Your page is made with our model sentences." : "The AI does not answer right now. Your page is made with our model sentences.");
}

export interface FoundPhoto extends Omit<StockPhoto, "small" | "large"> { query: string; page: number }
export async function findPhotos(query: string, page: number): Promise<FoundPhoto[]> {
  if (!query) return [];
  try { const res = await fetch(`/api/landing/photos?${new URLSearchParams({ q: query, page: String(page) })}`); return res.ok ? ((await res.json()) as { photos: Omit<FoundPhoto, "query" | "page">[] }).photos.map((p) => ({ ...p, query, page })) : []; } catch { return []; }
}
export const photoUrl = (p: FoundPhoto, size: "s" | "l") => `/api/landing/photo?${new URLSearchParams({ q: p.query, page: String(p.page), id: p.id, size })}`;
/** Copies a chosen photo into the shop's own folder, with its author and source. */
export async function keepPhoto(p: FoundPhoto, pageId: string): Promise<{ path: string; credit: Credit }> {
  const path = await uploadPublic(`${await currentUserId()}/landing/${pageId}/${p.id}-${crypto.randomUUID().slice(0, 6)}`, await resize(photoUrl(p, "l"), 900));
  return { path, credit: { author: p.author, link: p.link, source: p.source } };
}
