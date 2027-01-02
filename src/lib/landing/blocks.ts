/** Landing pages of the new kind: one product, no menu, made of blocks. Rules only, so they can be tested directly. */
import type { Variant } from "../products/variants.ts";
import type { Product } from "../products/types";
import { offerPrice, variantPrice, type Pricing } from "../pricing/engine.ts";
import type { Storefront } from "../shop/builder";
import type { PublicShop, QuantityOffer, ShopProduct } from "../shop/types";
import type { Faq, PageLanguage } from "../storefront/types";
import type { ThemeId } from "../themes/registry";
import type { CutShape } from "./cutout.ts";
import type { Palette } from "./palette.ts";
import { kindOf, openingOf, wordsOf, type Voice } from "./words.ts";

export type BlockType = "hero" | "compare" | "show" | "reviews" | "offers" | "form" | "more" | "steps" | "foryou" | "imagine" | "benefits" | "choice" | "box";
export interface BlockItem { title: string; text: string; /** A product photo's id, "lib:name" from STORAVID's library, or a file of the public folder. */ photo?: string; /** Where a point lies on the photo, in percent. */ x?: number; y?: number; /** For a photo of the parcel: the colour or version it shows. */ shows?: string }
export interface Block { id: string; type: BlockType; hidden?: boolean; title?: string; text?: string; button?: string; photo?: string; /** A short video or a GIF, in place of the points on the photo. The photo is then its first picture. */ video?: string; /** How long it lasts. */ seconds?: number; /** For a photo of the parcel: the colour or version it shows. */ shows?: string; items?: BlockItem[] }
export type LandingTemplate = "" | "routine" | "choix" | "demonstration";
export type Model = Exclude<LandingTemplate, "">;
export const MODELS: { id: Model; label: string; hint: string }[] = [
  { id: "routine", label: "Routine", hint: "For care and everyday products: the problem, the answer, three points on the photo" },
  { id: "choix", label: "Choice", hint: "For several colours or versions: each one shown large, and the page takes its colour" },
  { id: "demonstration", label: "Demonstration", hint: "For a product that must be seen working: a short video, and what is in the parcel" },
];

/** In the order of the Routine model. The optional ones are added by hand, or come with another model. */
export const BLOCKS: { type: BlockType; label: string; hint: string; /** Needed, so never removed. */ fixed?: boolean; optional?: boolean; items?: number }[] = [
  { type: "hero", label: "Opening", hint: "A question the buyer already asks, photo, price and button", fixed: true },
  { type: "compare", label: "Problem and solution", hint: "Two pairs of pictures, three at most, with a spoken sentence each", items: 6 },
  { type: "show", label: "The demonstration", hint: "One sentence, and three points on the photo or a short video", items: 3 },
  { type: "reviews", label: "Customer reviews", hint: "Only real ones. Hidden while there are none" },
  { type: "offers", label: "Offers", hint: "Variants, and how many pieces" },
  { type: "form", label: "Guarantee and form", hint: "What you accept, then the order form", fixed: true },
  { type: "more", label: "To know more", hint: "Everything folded: size, parcel, real questions", items: 6 },
  { type: "choice", label: "The choice, in large", hint: "Each colour or version, with a few words on the chosen one", optional: true },
  { type: "box", label: "In the parcel", hint: "What the buyer receives, one line each", optional: true, items: 4 },
  { type: "steps", label: "Three steps", hint: "Three short steps, with a photo each", optional: true, items: 3 },
  { type: "foryou", label: "It is for you if…", hint: "Two or three situations", optional: true, items: 3 },
  { type: "imagine", label: "Imagine tomorrow morning", hint: "One sentence and a photo", optional: true },
  { type: "benefits", label: "Benefits in three pictures", hint: "Three pictures, a few words each", optional: true, items: 3 },
];
export const LIBRARY = ["dishes", "cables", "shelf", "clock", "bag", "stain"] as const;

/** A photo without its background: the file, and where the product is and stands on it. */
export interface Cut extends CutShape { path: string }
export interface Review { id: string; rating: number; body: string; name: string; city: string; delivered: boolean }
export interface Reviews { rating: { average: number; count: number } | null; list: Review[] }

export interface PublicLanding {
  slug: string; template: LandingTemplate; style: ThemeId; language: PageLanguage; title: string; shareTitle: string; sharePhoto: string;
  voice: Voice; palette: Palette; cutouts: Record<string, Cut>; reviews: Reviews; blocks: Block[]; photos: Record<string, { s: string; l: string; edge?: string; fade?: "all" | "band" | "" }>; product: ShopProduct; shop: PublicShop;
}

/** Complete pairs only: a problem without its answer is not shown. */
export const pairsOf = (b: Block): [BlockItem, BlockItem][] => { const i = b.items ?? [], out: [BlockItem, BlockItem][] = []; for (let n = 0; n + 1 < i.length && out.length < 3; n += 2) if (i[n].text.trim() && i[n + 1].text.trim()) out.push([i[n], i[n + 1]]); return out; };
/** An answer without its question, or the other way round, is not ready. */
export const filled = (b: Block) => (b.items ?? []).filter((i) => i.title.trim() && (b.type !== "more" || i.text.trim() || i.photo));
/** A block with nothing in it is not shown to buyers, and the merchant is told. */
export function isEmpty(b: Block, more: { reviews?: number; delivery?: boolean } = {}): boolean {
  if (b.type === "hero") return !b.title?.trim();
  if (b.type === "compare") return !pairsOf(b).length;
  if (b.type === "show") return !b.text?.trim() && !b.video && !filled(b).length;
  if (b.type === "reviews") return !more.reviews;
  if (b.type === "imagine") return !b.text?.trim();
  if (b.type === "more") return !filled(b).length && !more.delivery;
  return ["steps", "foryou", "benefits", "box"].includes(b.type) && !filled(b).length;
}

const item = (title = "", text = "", photo?: string): BlockItem => ({ title, text, ...(photo && { photo }) });
const block = (type: BlockType, more: Partial<Block> = {}): Block => ({ id: `${type}-${crypto.randomUUID().slice(0, 6)}`, type, ...more });
export const newBlock = (type: BlockType): Block => block(type, { items: type === "compare" ? [0, 1, 2, 3].map(() => item()) : ["steps", "benefits", "show", "foryou", "box"].includes(type) ? [0, 1, 2].map(() => item()) : type === "more" ? [item()] : undefined });

const split = (text: string): BlockItem => { const [title, ...rest] = text.split(/\s*[:–—]\s+/); return rest.length && title.length <= 30 ? { title, text: rest.join(" : ").slice(0, 70) } : { title: text.slice(0, 60), text: "" }; };

/** What the buyer chooses first: the colour, else the size, else the model. Null when there is nothing to choose between. */
export function choiceOf(variants: { color: string; size: string; model: string }[]): { axis: "color" | "size" | "model"; values: string[] } | null {
  for (const axis of ["color", "size", "model"] as const) { const values = [...new Set(variants.map((v) => v[axis]).filter(Boolean))]; if (values.length > 1) return { axis, values }; }
  return null;
}
/** Choice suits a product with at least two versions, each with its own photo. Anything else starts with Routine. */
export const modelFor = (variants: { color: string; size: string; model: string; imageId?: string | null }[]): Model => { const c = choiceOf(variants); return c && new Set(c.values.map((x) => variants.find((v) => v[c.axis] === x)?.imageId).filter(Boolean)).size >= 2 ? "choix" : "routine"; };

/** The sections of each model, in order. They hold the same things, so changing the model keeps every word. */
const ORDER: Record<Model, BlockType[]> = {
  routine: ["hero", "compare", "show", "reviews", "offers", "form", "more"],
  choix: ["hero", "choice", "compare", "reviews", "offers", "form", "more"],
  demonstration: ["hero", "show", "compare", "box", "reviews", "offers", "form", "more"],
};
export function blocksFor(model: Model, product: Product, language: PageLanguage, voice: Voice = {}, choices: string[] = []): Block[] {
  const all = routineFrom(product, language, undefined, voice), w = wordsOf(language);
  return ORDER[model].map((t) => t === "choice" ? block("choice", { items: choices.map((c) => item(c)) }) : t === "box" ? block("box", { items: [item(), item(), item()] }) : all.find((b) => b.type === t)!)
    .map((b) => (b.type === "more" && model === "demonstration" ? { ...b, items: b.items?.filter((i) => i.title !== w.box) } : b));
}
/** The merchant's photo of the parcel, put where the page speaks of it: its own section, or the folded answer. */
export function withParcelPhoto(blocks: Block[], photo: string, language: PageLanguage, shows?: string): Block[] {
  const w = wordsOf(language);
  if (blocks.some((b) => b.type === "box")) return blocks.map((b) => (b.type === "box" ? { ...b, photo, shows } : b));
  return blocks.map((b) => { if (b.type !== "more") return b; const items = b.items ?? [], at = items.findIndex((i) => i.title === w.box); return { ...b, items: at < 0 ? [...items, { ...item(w.box), photo, shows }] : items.map((i, n) => (n === at ? { ...i, photo, shows } : i)) }; });
}
/** Another model with the merchant's own sections. One the new model does not use is hidden, never thrown away. */
export function changeModel(now: Block[], fresh: Block[]): Block[] {
  const kept = fresh.map((f) => { const b = now.find((x) => x.type === f.type); return b ? { ...b, hidden: undefined } : f; });
  const left = now.filter((b) => !fresh.some((f) => f.type === b.type) && !isEmpty(b, { reviews: 1, delivery: true }) && b.type !== "choice").map((b) => ({ ...b, hidden: true }));
  return [...kept, ...left].map((b) => (b.hidden === undefined ? (({ hidden: _, ...rest }) => rest)(b) : b));
}

/** The Routine model, filled only with what the merchant already wrote. Whatever is unknown stays empty for the guide to ask. */
export function routineFrom(product: Product, language: PageLanguage, earlier?: { title: string; headline: string; benefits: string[]; faq: Faq[] }, voice: Voice = {}): Block[] {
  const w = wordsOf(language), start = openingOf(language, kindOf(product.category), product.name, voice), first = product.description.split(/\n|(?<=[.!?])\s/)[0]?.trim() ?? "", photos = product.images.map((i) => i.id);
  const facts = (earlier?.benefits?.length ? earlier.benefits : product.benefits).slice(0, 3).map(split);
  return [
    block("hero", { title: (earlier?.title || start.title).slice(0, 120), text: (earlier ? earlier.headline || first : start.text).slice(0, 110), photo: photos[0] }),
    block("compare", { items: [0, 1].flatMap((n) => [item(), item("", "", photos[n + 1] ?? photos[0])]) }),
    block("show", { text: first.slice(0, 130), photo: photos[0], items: facts }),
    block("reviews"), block("offers"), block("form"),
    block("more", { items: [item(w.features, product.features.join("\n").slice(0, 600)), item(w.box, ""), ...(earlier?.faq ?? []).slice(0, 4).map((f) => item(f.q.slice(0, 120), f.a.slice(0, 600)))] }),
  ];
}

const spoken = (b: Block) => JSON.stringify([b.title ?? "", b.text ?? "", (b.items ?? []).map((i) => [i.title, i.text])]);
/** True when writing a section again would lose words the merchant typed. */
export const wouldLose = (now: Block, fresh: Block | undefined) => !!fresh && !isEmpty(now, { delivery: false }) && spoken(now) !== spoken(fresh);
/** Writes one section again from the product. Its place, its photos and its visibility stay. */
export const rewritten = (now: Block, fresh: Block): Block => ({ ...now, title: fresh.title, text: fresh.text, items: fresh.items?.map((i, n) => ({ ...i, photo: now.items?.[n]?.photo ?? i.photo, x: now.items?.[n]?.x ?? i.x, y: now.items?.[n]?.y ?? i.y })) });

/** What the guide learned, put where it belongs. An empty answer leaves its section empty, and therefore hidden. */
export interface Answers { hook: string; reply: string; problems: [string, string]; changes: [string, string]; use: string; questions: BlockItem[]; box: string }
export function answersOf(blocks: Block[], language: PageLanguage): Answers {
  const of = (t: BlockType) => blocks.find((b) => b.type === t), pair = of("compare")?.items ?? [], w = wordsOf(language), more = of("more")?.items ?? [];
  return { hook: of("hero")?.title ?? "", reply: of("hero")?.text ?? "", problems: [pair[0]?.text ?? "", pair[2]?.text ?? ""], changes: [pair[1]?.text ?? "", pair[3]?.text ?? ""], use: of("show")?.text ?? "",
    questions: [...more.filter((i) => i.title !== w.features && i.title !== w.box), item(), item()].slice(0, 4), box: of("box") ? filled(of("box")!).map((i) => i.title).join(", ") : more.find((i) => i.title === w.box)?.text ?? "" };
}
export function withAnswers(blocks: Block[], a: Answers, language: PageLanguage): Block[] {
  const w = wordsOf(language);
  const apart = blocks.some((b) => b.type === "box" && !b.hidden);
  return blocks.map((b) => {
    if (b.type === "box") { const list = a.box.split(/[,\n]/).map((x) => x.trim()).filter(Boolean).slice(0, 4); return list.length ? { ...b, items: list.map((x, n) => ({ ...(b.items?.[n] ?? item()), title: x[0].toUpperCase() + x.slice(1) })) } : b; }
    if (b.type === "hero") return { ...b, title: a.hook.trim(), text: a.reply.trim() };
    if (b.type === "compare") { const at = (n: number) => b.items?.[n] ?? item(); return { ...b, items: [{ ...at(0), text: a.problems[0].trim() }, { ...at(1), text: a.changes[0].trim() }, { ...at(2), text: a.problems[1].trim() }, { ...at(3), text: a.changes[1].trim() }, ...(b.items ?? []).slice(4)] }; }
    if (b.type === "show") return { ...b, text: a.use.trim() };
    if (b.type === "more") { const facts = (b.items ?? []).find((i) => i.title === w.features) ?? item(w.features); return { ...b, items: [facts, ...(apart ? [] : [{ ...((b.items ?? []).find((i) => i.title === w.box) ?? item(w.box)), text: a.box.trim() }]), ...a.questions.filter((q) => q.title.trim())] }; }
    return b;
  });
}

/** "Page claire": advice before publishing, never a refusal. */
export function clarity(blocks: Block[], s: { guarantees: number; photos: number; screens: number; delivery: boolean }, language: PageLanguage): { label: string; ok: boolean }[] {
  const w = wordsOf(language), of = (t: BlockType) => blocks.find((b) => b.type === t && !b.hidden), more = of("more"), has = (title: string) => !!more && filled(more).some((i) => i.title === title);
  const ready = (t: BlockType) => { const b = of(t); return !!b && !isEmpty(b); };
  return [
    { label: "Problem and solution", ok: ready("compare") }, { label: "The demonstration", ok: ready("show") || !!of("choice") }, { label: "Guarantee", ok: s.guarantees > 0 }, { label: "Size and care", ok: has(w.features) }, { label: "What is in the parcel", ok: has(w.box) || ready("box") },
    { label: "Real questions", ok: !!more && filled(more).some((i) => i.title !== w.features && i.title !== w.box) }, { label: "At least 3 photos", ok: s.photos >= 3 }, { label: "5 screens at most", ok: s.screens <= 5.05 },
  ];
}
/** What to fold or take out first when the page is too long. */
export const heaviest = (sizes: Partial<Record<BlockType, number>>) => (Object.entries(sizes) as [BlockType, number][]).filter(([t]) => !["hero", "form", "offers", "choice"].includes(t)).sort((a, b) => (Number(!!BLOCKS.find((k) => k.type === b[0])?.optional) - Number(!!BLOCKS.find((k) => k.type === a[0])?.optional)) || b[1] - a[1])[0]?.[0];

/** Why the page cannot go online yet. The database applies the same rules. */
export function landingProblems(blocks: Block[], state: { storeId: string | null; shop: Pick<Storefront, "status"> | null; onSale: boolean }): string[] {
  const open = (t: BlockType) => blocks.some((b) => b.type === t && !b.hidden);
  return [
    ...(!state.storeId ? ["Choose a store before publishing, so its orders are filed under it. You can create one under My Stores."] : []),
    ...(state.storeId && state.shop?.status !== "published" ? ["Publish this store's sales site first: the page uses its prices, offers and delivery."] : []),
    ...(state.storeId && !state.onSale ? ["Put this product on show in the store's sales site, with a price."] : []),
    ...(!open("form") ? ["Show the order form."] : []),
    ...(!open("hero") || blocks.some((b) => b.type === "hero" && isEmpty(b)) ? ["Give the page a title."] : []),
  ];
}

/** The product as buyers of this shop will see it, for a preview before anything is saved. */
export function previewProduct(product: Product, variants: Variant[], base: number, pricing: Pricing, currency: string, soldOut: boolean): ShopProduct {
  const tiers = pricing.quantity?.on ? pricing.quantity.tiers : [];
  const offers = (price: number): QuantityOffer[] => tiers.map((t) => { const total = offerPrice(t, base * t.quantity, price * t.quantity, pricing.rounding ?? 0, currency); return { quantity: t.quantity, total, saved: price * t.quantity - total }; }).filter((o) => o.total > 0 && o.saved > 0).sort((a, b) => a.quantity - b.quantity);
  const list = variants.map((v) => { const price = variantPrice(pricing, v.id, product.currency === currency ? v.price : null, base, currency); const at = product.images.findIndex((i) => i.id === v.imageId); return { id: v.id, color: v.color, size: v.size, model: v.model, price, compareAtPrice: null, soldOut: !v.available || v.stock === 0, stock: v.stock, photo: at < 0 ? null : at, offers: offers(price) }; });
  return {
    id: product.id, slug: product.slug, name: product.name, category: product.category, price: list.length ? Math.min(...list.map((v) => v.price)) : base, compareAtPrice: null, soldOut, image: product.images[0]?.url ?? "",
    description: product.description, benefits: product.benefits, features: product.features, images: product.images.map((i) => i.url), photos: product.images.map((i) => ({ s: i.url, l: i.url })),
    variants: list, labels: product.optionLabels, stock: product.stock ?? null, offers: list.length ? [] : offers(base),
  };
}
