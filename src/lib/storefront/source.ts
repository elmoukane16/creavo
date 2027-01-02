/**
 * The ad a buyer came from. Noted at their first visit to a page or shop, kept in their own browser until they order, and sent
 * with the order only. Nobody is followed: no name, no identifier, nothing when the source is unknown.
 */
export interface OrderSource { ad: string; source: string; campaign: string; content: string }

const KEPT = 30 * 86_400_000;
const tidy = (v: string | null, max: number) => (v ?? "").replace(/[\u0000-\u001f\u007f]+/g, " ").trim().slice(0, max);
/** What the ad networks add to a link by themselves, when the merchant wrote no source. */
const CLICKS: [string, string][] = [["fbclid", "facebook"], ["ttclid", "tiktok"], ["gclid", "google"], ["gbraid", "google"], ["wbraid", "google"], ["ScCid", "snapchat"], ["epik", "pinterest"], ["twclid", "x"]];
const SITES: [RegExp, string][] = [[/(^|\.)(facebook\.com|fb\.com|fb\.me)$/, "facebook"], [/(^|\.)instagram\.com$/, "instagram"], [/(^|\.)tiktok\.com$/, "tiktok"], [/(^|\.)google\.[a-z.]+$/, "google"],
  [/(^|\.)(whatsapp\.com|wa\.me)$/, "whatsapp"], [/(^|\.)(youtube\.com|youtu\.be)$/, "youtube"], [/(^|\.)snapchat\.com$/, "snapchat"], [/(^|\.)pinterest\.[a-z.]+$/, "pinterest"], [/^(t\.co|x\.com|twitter\.com)$/, "x"]];

/** From the address of the visit, then from the site before it. Null when neither says anything. */
export function sourceOf(search: string, referrer: string): OrderSource | null {
  const q = new URLSearchParams(search);
  const source = tidy(q.get("utm_source"), 120), campaign = tidy(q.get("utm_campaign"), 200), content = tidy(q.get("utm_content"), 200);
  let host = ""; try { host = new URL(referrer).hostname.toLowerCase(); } catch { /* none */ }
  const ad = source || CLICKS.find(([k]) => q.has(k))?.[1] || SITES.find(([site]) => site.test(host))?.[1] || "";
  return ad || campaign || content ? { ad, source, campaign, content } : null;
}

const key = (place: string) => `storavid-source-${place}`, door = (place: string) => `storavid-arrival-${place}`;
/** A landing page shares its shop's place, so a buyer who goes from one to another keeps the ad they came from. */
export const placeOf = (slug: string, shop = "") => (shop ? `s-${shop}` : `p-${slug}`);
/**
 * Runs inside the HTML itself, before the page's scripts: on a slow line a buyer can move on before those arrive.
 * It only puts the address aside; `noteSource` reads it on whichever page starts first, then removes it.
 */
export const arrivalScript = (place: string) => `(()=>{try{const k=${JSON.stringify(door(place)).replace(/</g, "\\u003c")},q=location.search,r=document.referrer;if(!q&&(!r||r.startsWith(location.origin+"/")))return;const a=JSON.parse(localStorage.getItem(k)||"[]");if(a.length<5)localStorage.setItem(k,JSON.stringify([...a,[q,r,Date.now()]]))}catch{}})()`;
function arrivals(place: string): [string, string, number][] {
  const kept = localStorage.getItem(door(place));
  if (!kept) return [];
  localStorage.removeItem(door(place));
  try { return JSON.parse(kept); } catch { return []; }
}
/** `place` is one shop with all its landing pages, or one landing page without a shop: never two merchants. The first known source wins over every later one. */
export function noteSource(place: string, now = Date.now()) {
  try {
    const visits = [...arrivals(place), [window.location.search, document.referrer, now] as const];
    if (readSource(place, now)) return;
    for (const [search, referrer, at] of visits) {
      const found = now - at < KEPT && sourceOf(search, referrer);
      if (found) return localStorage.setItem(key(place), JSON.stringify({ ...found, at }));
    }
  } catch { /* the browser keeps nothing: the order simply has no source */ }
}
export function readSource(place: string, now = Date.now()): OrderSource | null {
  try {
    const { at, ...source } = JSON.parse(localStorage.getItem(key(place)) ?? "null") ?? {};
    return at && now - at < KEPT ? (source as OrderSource) : null;
  } catch { return null; }
}
/** Once ordered, the next visit starts anew. */
export function forgetSource(place: string) { try { localStorage.removeItem(key(place)); } catch { /* nothing kept */ } }
