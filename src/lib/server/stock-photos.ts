/** Pexels first, then Pixabay. Searches are kept 24 hours; a chosen photo is copied, never linked. Server code only. */
import { cleanQuery, PEOPLE, UNFIT, type StockPhoto } from "../landing/stock.ts";
import type { SupabaseConfig } from "./supabase.ts";

type Env = Record<string, string | undefined>;
const HOSTS = ["images.pexels.com", "pixabay.com", "cdn.pixabay.com"];
const ONCE = 6;
export const stockReady = (env: Env = process.env) => Boolean(env.PEXELS_API_KEY?.trim() || env.PIXABAY_API_KEY?.trim());

const get = async (url: string, headers: Record<string, string> = {}) => { const res = await fetch(url, { headers, cache: "no-store", signal: AbortSignal.timeout(8000) }); return res.ok ? res.json() : null; };
const fit = (words: string) => !UNFIT.test(words) && !PEOPLE.test(words);

async function pexels(key: string, query: string, page: number): Promise<StockPhoto[]> {
  const body = await get(`https://api.pexels.com/v1/search?${new URLSearchParams({ query, per_page: "15", page: String(page), orientation: "landscape" })}`, { Authorization: key }) as { photos?: { id: number; url: string; alt?: string; photographer?: string; src: { medium: string; large: string } }[] } | null;
  return (body?.photos ?? []).filter((p) => fit(`${p.alt ?? ""} ${p.url.replace(/[-/]/g, " ")}`)).map((p) => ({ id: `pexels-${p.id}`, source: "Pexels", author: (p.photographer ?? "").slice(0, 80), link: p.url, small: p.src.medium, large: p.src.large }));
}
async function pixabay(key: string, query: string, page: number): Promise<StockPhoto[]> {
  const body = await get(`https://pixabay.com/api/?${new URLSearchParams({ key, q: query, image_type: "photo", orientation: "horizontal", safesearch: "true", per_page: "15", page: String(page) })}`) as { hits?: { id: number; pageURL: string; tags?: string; user?: string; webformatURL: string; largeImageURL: string }[] } | null;
  return (body?.hits ?? []).filter((p) => fit(p.tags ?? "")).map((p) => ({ id: `pixabay-${p.id}`, source: "Pixabay", author: (p.user ?? "").slice(0, 80), link: p.pageURL, small: p.webformatURL, large: p.largeImageURL }));
}

async function rest(config: SupabaseConfig, path: string, body?: object) {
  const res = await fetch(`${config.url}/rest/v1/${path}`, { method: body ? "POST" : "GET", cache: "no-store", headers: { apikey: config.serviceKey, Authorization: `Bearer ${config.serviceKey}`, "Content-Type": "application/json" }, body: body && JSON.stringify(body) });
  if (!res.ok) throw new Error("Database request failed");
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}
/** Never throws for a library that is down: the merchant still has their own photo and STORAVID's pictures. */
export async function searchStock(config: SupabaseConfig, wanted: string, page: number, env: Env = process.env): Promise<StockPhoto[]> {
  const query = cleanQuery(wanted);
  if (query.length < 3 || UNFIT.test(query)) return [];
  const kept = await rest(config, `photo_searches?select=results&query=eq.${encodeURIComponent(query)}&page=eq.${page}&fetched_at=gte.${encodeURIComponent(new Date(Date.now() - 86_400_000).toISOString())}`).catch(() => null) as { results: StockPhoto[] }[] | null;
  if (kept?.length) return kept[0].results;
  const first = env.PEXELS_API_KEY?.trim(), second = env.PIXABAY_API_KEY?.trim();
  let found = first ? await pexels(first, query, page).catch(() => []) : [];
  if (found.length < 3 && second) found = [...found, ...await pixabay(second, query, page).catch(() => [])];
  found = found.filter((p) => [p.small, p.large].every((u) => { try { const x = new URL(u!); return x.protocol === "https:" && HOSTS.includes(x.hostname); } catch { return false; } })).slice(0, ONCE);
  if (found.length) await rest(config, "rpc/keep_photo_search", { p_query: query, p_page: page, p_results: found }).catch(() => null);
  return found;
}
/** The file of a photo that one of our own searches returned. The browser names it; it never gives an address. */
export async function stockFile(config: SupabaseConfig, query: string, page: number, id: string, large: boolean): Promise<Response | null> {
  const photo = (await searchStock(config, query, page)).find((p) => p.id === id);
  if (!photo) return null;
  const res = await fetch((large ? photo.large : photo.small)!, { redirect: "error", cache: "no-store", signal: AbortSignal.timeout(10_000) });
  return res.ok && /^image\/(jpeg|png|webp)/.test(res.headers.get("content-type") ?? "") ? res : null;
}
