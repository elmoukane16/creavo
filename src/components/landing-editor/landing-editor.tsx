"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowDown, ArrowUp, Check, Eye, EyeOff, ImagePlus, MessageCircleQuestion, Plus, RefreshCw, Sparkles, Trash2 } from "lucide-react";
import { useT } from "@/lib/i18n/use-t";
import { useLanguage } from "@/lib/language";
import { Landing } from "@/components/themes/landing/landing";
import { LandingFrame } from "@/components/themes/landing/landing-frame";
import { pictureOf } from "@/components/themes/landing/picture";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { SegmentedFilter } from "@/components/ui/tabs";
import { answersOf, BLOCKS, clarity, heaviest, isEmpty, landingProblems, LIBRARY, blocksFor, changeModel, choiceOf, MODELS, newBlock, rewritten, withAnswers, type Model, wouldLose, type Block, type BlockItem, type BlockType, type PublicLanding } from "@/lib/landing/blocks";
import { writerStatus } from "@/lib/landing/ask";
import { pageEvents, type OwnReview, type PageEvent } from "@/lib/landing/repository";
import { promises, wordsOf, type Guarantee } from "@/lib/landing/words";
import { validateFile } from "@/lib/products/images";
import type { Product } from "@/lib/products";
import { currentUserId, resize, uploadPublic } from "@/lib/shop/media";
import { PAGE_LANGUAGES, type LandingPage, type PageLanguage } from "@/lib/storefront/types";
import { readyThemes, type ThemeId } from "@/lib/themes/registry";
import { cn } from "@/lib/utils";
import { ColorsCard, GuaranteeCard, ReviewsCard } from "./cards";
import { Guide } from "./guide";
import { VideoField } from "./video-field";
import { PlacePoints } from "./place-points";
import { pageAsSeen, type ShopProductState } from "./use-shop-product";

export const problemsOf = (page: LandingPage, s: ShopProductState) => landingProblems(page.blocks ?? [], { storeId: page.storeId, shop: s.shop, onSale: s.onSale });
/** A phone of 390 by 844, the one the model is measured on. */
const SCREEN = 844;
type Look = Pick<PublicLanding, "photos" | "cutouts">;

function Photos({ product, look, value, onChange, label, library, pageId }: { product: Product; look: Look; value?: string; onChange: (ref: string) => void; label: string; /** Also offers STORAVID's pictures of everyday annoyances. */ library?: boolean; pageId: string }) {
  const tr = useT();
  const input = React.useRef<HTMLInputElement>(null);
  const [state, setState] = React.useState("");
  const refs = [...product.images.map((i) => i.id), ...(value?.includes("/") ? [value] : []), ...(library ? LIBRARY.map((l) => `lib:${l}`) : [])];
  async function upload(file: File) {
    const problem = validateFile(file);
    if (problem) return setState(problem);
    setState("Uploading…");
    const url = URL.createObjectURL(file);
    try { onChange(await uploadPublic(`${await currentUserId()}/landing/${pageId}/${crypto.randomUUID().slice(0, 12)}`, await resize(url, 900))); setState(""); } catch (e) { setState(e instanceof Error ? e.message : "A photo could not be uploaded."); } finally { URL.revokeObjectURL(url); }
  }
  return (
    <div>
      <div role="group" aria-label={label} className="flex flex-wrap gap-2">
        {refs.map((ref, n) => <button key={ref} type="button" aria-label={ref.startsWith("lib:") ? tr("STORAVID picture {n}", { n: n + 1 }) : tr("Photo {n}", { n: n + 1 })} aria-pressed={value === ref} onClick={() => onChange(value === ref ? "" : ref)} className={cn("size-14 overflow-hidden rounded-field border-2", value === ref ? "border-accent" : "border-transparent opacity-60 hover:opacity-100")}>{/* eslint-disable-next-line @next/next/no-img-element */}<img src={pictureOf(ref, look, "s")} alt="" className="size-full object-cover" /></button>)}
        <button type="button" aria-label={tr("Add your photo")} onClick={() => input.current?.click()} className="grid size-14 place-items-center rounded-field border border-dashed border-field-line"><ImagePlus className="size-5" /></button>
      </div>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void upload(f); }} />
      {state && <p role="status" className="mt-1 text-sm text-muted">{tr(state)}</p>}
    </div>
  );
}

const WORDS: Record<BlockType, { title?: string; text?: string; button?: string; photo?: boolean; item?: [string, string | null]; photos?: boolean }> = {
  hero: { title: "The question", text: "Your answer, in one line", button: "Button", photo: true }, compare: { title: "Title", text: "One sentence under the title", button: "Button", item: ["", "Spoken sentence"], photos: true }, show: { title: "Title", text: "One sentence", button: "Button", photo: true, item: ["Point", "In a few words"] },
  reviews: { title: "Title" }, offers: { title: "Title" }, form: { title: "Title of the form" }, more: { title: "Title", item: ["Question", "Answer"] }, steps: { title: "Title", item: ["Step", "In a few words"], photos: true },
  choice: { title: "Title", text: "One sentence", button: "Button", item: ["", "In a few words"] }, box: { title: "Title", photo: true, item: ["What is inside", "In a few words"] },
  foryou: { title: "Title", item: ["Situation", null] }, imagine: { title: "Title", text: "One sentence", photo: true }, benefits: { title: "Title", item: ["Benefit", "In a few words"], photos: true },
};

function BlockCard({ b, page, product, look, known, choices, fresh, first, last, set, move, remove }: { /** The names of the product's versions, for the large choice. */ choices: string[]; b: Block; page: LandingPage; product: Product; look: Look; known: { reviews: number; delivery: boolean }; /** The section as STORAVID would write it from the product. */ fresh?: Block; first: boolean; last: boolean; set: (patch: Partial<Block>) => void; move: (by: -1 | 1) => void; remove: () => void }) {
  const tr = useT();
  const kind = BLOCKS.find((k) => k.type === b.type)!, words = WORDS[b.type], items = b.type === "choice" ? choices.map((c) => b.items?.find((i) => i.title === c) ?? { title: c, text: "" }) : b.items ?? [], pairs = b.type === "compare", named = b.type === "choice", own = wordsOf(page.language, page.voice, product.name);
  const setItem = (i: number, patch: Partial<BlockItem>) => set({ items: items.map((x, n) => (n === i ? { ...x, ...patch } : x)) });
  const usual: Partial<Record<BlockType, string>> = { show: own.show, reviews: own.reviews, offers: own.howMany, form: own.where, more: own.more, steps: own.steps, foryou: own.forYou, imagine: own.imagine, benefits: own.benefits, box: own.inParcel };
  const [sure, setSure] = React.useState(false);
  const again = () => { setSure(false); if (fresh) set(rewritten(b, fresh)); };
  const name = tr(kind.label), empty = isEmpty(b, known);
  return (
    <li className={cn("rounded-card border border-line bg-surface", b.hidden && "opacity-70")}>
      <details>
        <summary className="flex min-h-14 cursor-pointer items-center gap-2 px-4"><span className="min-w-0 flex-1"><span className="block text-sm font-semibold">{name}</span><span className={cn("block text-xs", empty && !b.hidden ? "text-accent-ink" : "text-muted")}>{b.hidden ? tr("Hidden") : empty && b.type !== "reviews" ? tr("To complete: buyers do not see it yet") : tr(kind.hint)}</span></span></summary>
        <div className="space-y-4 border-t border-line p-4">
          {words.title && <div><Label htmlFor={`${b.id}-t`}>{tr(words.title)}</Label><Input id={`${b.id}-t`} maxLength={b.type === "hero" ? 90 : 60} value={b.title ?? ""} placeholder={usual[b.type]} onChange={(e) => set({ title: e.target.value })} /></div>}
          {words.text && <div><Label htmlFor={`${b.id}-x`}>{tr(words.text)}</Label><Input id={`${b.id}-x`} maxLength={130} value={b.text ?? ""} onChange={(e) => set({ text: e.target.value })} /></div>}
          {words.button && <div><Label htmlFor={`${b.id}-b`}>{tr(words.button)}</Label><Input id={`${b.id}-b`} maxLength={30} value={b.button ?? ""} placeholder={b.type === "hero" ? own.order : own.want} onChange={(e) => set({ button: e.target.value })} /></div>}
          {words.photo && <Photos product={product} look={look} pageId={page.id} value={b.photo} label={tr("Photo")} onChange={(photo) => set({ photo })} />}
          {b.type === "box" && <div className="space-y-2"><p className="text-sm text-muted">{tr("Without a photo here, the buyer sees their own pieces in the colour they chose. A photo of the parcel is shown only for one piece.")}</p>{b.photo && choices.length > 0 && <><Label htmlFor={`${b.id}-w`}>{tr("This photo shows")}</Label><Select id={`${b.id}-w`} value={b.shows ?? ""} onChange={(e) => set({ shows: e.target.value || undefined })}><option value="">{tr("Choose…")}</option>{choices.map((c) => <option key={c} value={c}>{c}</option>)}</Select></>}</div>}
          {b.type === "show" && <VideoField b={b} pageId={page.id} set={set} />}
          {b.type === "show" && !b.video && <PlacePoints items={items} src={pictureOf(b.photo || product.images[0]?.id, look)} onChange={(next) => set({ items: next })} />}
          {b.type === "offers" && page.storeId && <Link href={`/stores/${page.storeId}/offers/${product.id}`} className="inline-flex min-h-11 items-center text-sm underline underline-offset-4">{tr("Price, variants and offers come from the shop: change them there")}</Link>}
          {b.type === "more" && <p className="text-sm text-muted">{tr("The delivery answer comes from the shop’s settings by itself.")}</p>}
          {named && !choices.length && <p className="text-sm text-muted">{tr("This product has only one version. Add variants to use this section.")}</p>}
          {words.item && !(b.type === "show" && b.video) && items.map((x, i) => (
            <fieldset key={i} className="space-y-2 rounded-field border border-line p-3">
              <legend className="px-1 text-xs text-muted">{named ? x.title : pairs ? tr(i % 2 ? "Solution {n}" : "Problem {n}", { n: Math.floor(i / 2) + 1 }) : `${tr(words.item![0])} ${i + 1}`}</legend>
              {!pairs && !named && <Input aria-label={`${tr(words.item![0])} ${i + 1}`} placeholder={tr(words.item![0])} maxLength={b.type === "show" ? 24 : 90} value={x.title} onChange={(e) => setItem(i, { title: e.target.value })} />}
              {words.item![1] && (b.type === "more" ? <Textarea aria-label={`${tr(words.item![1])} ${i + 1}`} placeholder={tr(words.item![1])} maxLength={600} value={x.text} className="min-h-16" onChange={(e) => setItem(i, { text: e.target.value })} /> : <Input aria-label={`${tr(words.item![1])} ${named ? x.title : i + 1}`} placeholder={tr(words.item![1])} maxLength={b.type === "show" ? 40 : 70} value={x.text} onChange={(e) => setItem(i, { text: e.target.value })} />)}
              {words.photos && <Photos product={product} look={look} pageId={page.id} library={pairs && i % 2 === 0} value={x.photo} label={`${tr("Photo")} ${i + 1}`} onChange={(photo) => setItem(i, { photo })} />}
              {!named && (!pairs || (i % 2 === 1 && items.length > 2)) && <Button type="button" size="sm" variant="ghost" aria-label={`${tr("Remove")} ${i + 1}`} onClick={() => set({ items: items.filter((_, n) => (pairs ? n !== i && n !== i - 1 : n !== i)) })}><Trash2 /> {pairs ? tr("Remove this pair") : tr("Remove")}</Button>}
            </fieldset>
          ))}
          {words.item && !named && items.length < (kind.items ?? 6) && <Button type="button" size="sm" variant="outline" onClick={() => set({ items: [...items, ...(pairs ? [{ title: "", text: "" }, { title: "", text: "" }] : [{ title: "", text: "" }])] })}><Plus /> {pairs ? tr("Add a pair") : tr("Add")}</Button>}
        </div>
      </details>
      <ConfirmDialog open={sure} title={tr("Replace your words?")} description={tr("This section contains words you wrote. Writing it again from the product removes them.")} confirmLabel="Replace" onConfirm={again} onCancel={() => setSure(false)} />
      <div className="flex justify-end gap-1 border-t border-line px-2 py-1">
        {fresh && ["hero", "show", "more"].includes(b.type) && <Button type="button" size="sm" variant="ghost" className="mr-auto" onClick={() => (wouldLose(b, fresh) ? setSure(true) : again())}><RefreshCw /> {tr("Write again")}</Button>}
        <Button type="button" size="sm" variant="ghost" aria-label={tr("Move {label} up", { label: name })} disabled={first} onClick={() => move(-1)}><ArrowUp /></Button>
        <Button type="button" size="sm" variant="ghost" aria-label={tr("Move {label} down", { label: name })} disabled={last} onClick={() => move(1)}><ArrowDown /></Button>
        {!kind.fixed && <Button type="button" size="sm" variant="ghost" aria-label={b.hidden ? tr("Show {label}", { label: name }) : tr("Hide {label}", { label: name })} onClick={() => set({ hidden: !b.hidden })}>{b.hidden ? <EyeOff /> : <Eye />}</Button>}
        {!kind.fixed && <Button type="button" size="sm" variant="ghost" aria-label={tr("Remove {x}", { x: name })} onClick={remove}><Trash2 /></Button>}
      </div>
    </li>
  );
}

const OPENED: Record<string, string> = { hero: "First button", compare: "After problem and solution", choice: "After the choice", show: "After the demonstration", bar: "Order bar" };
function Reading({ pageId }: { pageId: string }) {
  const tr = useT();
  const [events, setEvents] = React.useState<PageEvent[]>([]);
  React.useEffect(() => { void pageEvents(pageId).then(setEvents); }, [pageId]);
  const part = (kind: PageEvent["kind"], name: (k: string) => string) => { const own = events.filter((e) => e.kind === kind).sort((a, b) => b.n - a.n), all = own.reduce((s, e) => s + e.n, 0); return own.slice(0, 6).map((e) => <li key={e.key} className="flex justify-between gap-4"><span>{tr(name(e.key))}</span><span className="tabular-nums text-muted">{Math.round((e.n / all) * 100)} %</span></li>); };
  if (!events.length) return null;
  return <Card className="grid gap-5 p-5 text-sm sm:grid-cols-2"><div><h2 className="mb-2 font-semibold">{tr("Where visitors leave")}</h2><ul className="space-y-1.5">{part("left", (k) => (k === "end" ? "Read to the end" : BLOCKS.find((b) => b.type === k)?.label ?? k))}</ul></div><div><h2 className="mb-2 font-semibold">{tr("Which button opens the form")}</h2><ul className="space-y-1.5">{part("opened", (k) => OPENED[k] ?? k)}</ul></div></Card>;
}

/** The blocks of a landing page beside its live preview. Saving and publishing stay with the page around it. */
export function LandingEditor({ page, state, dirty, change }: { page: LandingPage; /** With changes that are not saved yet. */ dirty: boolean; state: ShopProductState; change: (patch: Partial<LandingPage>) => void }) {
  const tr = useT(), language = useLanguage();
  const [view, setView] = React.useState<"phone" | "computer">("phone");
  const [adding, setAdding] = React.useState("");
  const [all, setAll] = React.useState(false);
  const [asking, setAsking] = React.useState(false);
  const [reviews, setReviews] = React.useState<OwnReview[]>([]);
  const [ai, setAi] = React.useState(false);
  React.useEffect(() => { let open = true; void writerStatus("").then((s) => { if (open) setAi(s.ready); }); return () => { open = false; }; }, []);
  const [promised, setPromised] = React.useState<Guarantee | null>(null);
  const box = React.useRef<HTMLDivElement>(null), paper = React.useRef<HTMLDivElement>(null);
  const [width, setWidth] = React.useState(390);
  const [length, setLength] = React.useState<{ screens: number; parts: Partial<Record<BlockType, number>> }>({ screens: 0, parts: {} });
  React.useEffect(() => { const o = new ResizeObserver(([e]) => setWidth(e.contentRect.width)); if (box.current) o.observe(box.current); return () => o.disconnect(); }, [state.loading, state.product]);
  const { product, shop, entry, view: seen } = state;
  const blocks = page.blocks ?? [];
  // Measured on the preview itself, as a phone of 390 by 844 shows it.
  React.useEffect(() => {
    const el = paper.current;
    if (!el || view !== "phone") return;
    const measure = () => { const r = el.getBoundingClientRect(); if (!r.width) return; const k = 390 / r.width; setLength({ screens: Math.round((r.height * k * 10) / SCREEN) / 10, parts: Object.fromEntries([...el.querySelectorAll<HTMLElement>("[data-part]")].map((x) => [x.dataset.part, x.getBoundingClientRect().height * k])) }); };
    const o = new ResizeObserver(measure); o.observe(el); measure();
    return () => o.disconnect();
  }, [view, state.loading, product, page.blocks]);
  if (!product || !seen) return state.error ? <p role="alert" className="text-sm text-danger">{tr(state.error)}</p> : <Skeleton className="h-96" />;
  const guarantee = promised ?? shop?.guarantee ?? { cod: true };
  const setBlocks = (next: Block[]) => change({ blocks: next });
  const problems = state.loading ? [] : problemsOf(page, state);
  const rest = BLOCKS.filter((k) => !blocks.some((b) => b.type === k.type));
  const full = view === "phone" ? 390 : 1200;
  const shown = reviews.filter((r) => !r.hidden), look: Look = { photos: seen.photos, cutouts: page.cutouts ?? {} };
  const known = { reviews: shown.length, delivery: !!shop?.deliveryNote };
  const pictures = new Set(blocks.filter((b) => !b.hidden).flatMap((b) => [b.photo, ...(b.items ?? []).map((i) => i.photo)]).filter(Boolean)).size;
  const advice = clarity(blocks, { guarantees: promises(guarantee, wordsOf(page.language, page.voice)).length, photos: pictures, screens: length.screens, delivery: known.delivery }, page.language);
  const choices = choiceOf(seen.product.variants ?? [])?.values ?? [], model = page.template || "routine", fresh = blocksFor(model, product, page.language, page.voice, choices);
  const heavy = length.screens > 5 ? heaviest(length.parts) : undefined, voice = page.voice ?? {};
  return (
    <>
      {page.status !== "published" && problems.length > 0 && <Card className="mb-6 p-5"><h2 className="text-sm font-semibold">{tr("Before you can publish")}</h2><ul className="mt-2 list-disc space-y-1 pl-5 text-sm">{problems.map((m) => <li key={m}>{tr(m)}</li>)}</ul>{page.storeId && !state.onSale && <Link href={`/stores/${page.storeId}/shop`} className="mt-3 inline-flex min-h-11 items-center text-sm underline underline-offset-4">{tr("Open the sales site")}</Link>}</Card>}
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_420px]">
        <div className="min-w-0 space-y-4">
          <Card className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between"><div><h2 className="font-semibold">{tr("Write the page by talking")}</h2><p className="mt-1 text-sm text-muted">{tr("Six questions, as on the phone. Your words stay yours, and nothing is invented.")}</p></div><Button type="button" className="shrink-0" onClick={() => setAsking(true)}><MessageCircleQuestion /> {tr("Answer the questions")}</Button></Card>
          <div className="flex flex-wrap gap-2">{dirty && ai ? <p className="self-center text-sm text-muted">{tr("Save your changes first, then ask the AI.")}</p> : ai && <Button asChild variant="outline" size="sm"><Link href={`/landing-pages/generate?product=${product.id}&page=${page.id}`}><Sparkles /> {tr("Let the AI propose")}</Link></Button>}
          <Button type="button" variant="outline" size="sm" onClick={() => setAll(true)}><RefreshCw /> {tr("Generate the whole page again")}</Button></div>
          <ConfirmDialog open={all} title={tr("Generate the whole page again?")} description={tr("Every text goes back to what the product says, and the words you wrote are removed. Photos and colours stay. Nothing is online until you save.")} confirmLabel="Generate again" onCancel={() => setAll(false)} onConfirm={() => { setAll(false); setBlocks(fresh.map((f) => { const now = blocks.find((x) => x.type === f.type); return now ? rewritten(now, f) : f; })); }} />
          <Guide open={asking} start={answersOf(blocks, page.language)} onClose={() => setAsking(false)} onDone={(a) => { setBlocks(withAnswers(blocks, a, page.language)); setAsking(false); }} />
          <Card className="grid gap-4 p-5 sm:grid-cols-2">
            <div><Label htmlFor="l-store">{tr("Store")}</Label><Select id="l-store" value={page.storeId ?? ""} onChange={(e) => { setPromised(null); change({ storeId: e.target.value || null }); }}><option value="">{tr("Choose a store")}</option>{state.stores.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></div>
            <div><Label htmlFor="l-slug">{tr("Page address (after /p/)")}</Label><Input id="l-slug" maxLength={80} value={page.slug} onChange={(e) => change({ slug: e.target.value.toLowerCase().replace(/\s+/g, "-") })} />{page.status === "published" && <p className="mt-1 text-xs text-muted">{tr("Changing it breaks links you already shared.")}</p>}</div>
            <div><Label htmlFor="l-model">{tr("Page model")}</Label><Select id="l-model" value={model} onChange={(e) => { const next = e.target.value as Model; change({ template: next, blocks: changeModel(blocks, blocksFor(next, product, page.language, page.voice, choices)) }); }}>{MODELS.map((m) => <option key={m.id} value={m.id}>{tr(m.label)}</option>)}</Select><p className="mt-1 text-xs text-muted">{tr("Your words stay. A section the model does not use is hidden.")}</p></div>
            <div><Label htmlFor="l-style">{tr("Style")}</Label><Select id="l-style" value={page.style} onChange={(e) => change({ style: e.target.value as ThemeId })}>{readyThemes.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</Select></div>
            <div><Label htmlFor="l-language">{tr("Page language")}</Label><Select id="l-language" value={page.language} onChange={(e) => change({ language: e.target.value as PageLanguage })}>{PAGE_LANGUAGES.map((l) => <option key={l.id} value={l.id}>{tr(l.label)}</option>)}</Select></div>
            {page.language === "fr" && <div><Label htmlFor="l-you">{tr("You speak to the buyer with")}</Label><Select id="l-you" value={voice.tu ? "tu" : "vous"} onChange={(e) => change({ voice: { ...voice, tu: e.target.value === "tu" } })}><option value="vous">{tr("“vous”")}</option><option value="tu">{tr("“tu”")}</option></Select></div>}
            <div><Label htmlFor="l-me">{tr("You say")}</Label><Select id="l-me" value={voice.we ? "we" : "i"} onChange={(e) => change({ voice: { ...voice, we: e.target.value === "we" } })}><option value="i">{tr("“I”")}</option><option value="we">{tr("“we”")}</option></Select></div>
          </Card>
          <ColorsCard page={page} state={state} change={change} />
          <ul className="space-y-3">{blocks.map((b, i) => <BlockCard key={b.id} b={b} page={page} product={product} look={look} known={known} choices={choices} fresh={fresh.find((f) => f.type === b.type)} first={i === 0} last={i === blocks.length - 1} set={(patch) => setBlocks(blocks.map((x) => (x.id === b.id ? { ...x, ...patch } : x)))} move={(by) => { const next = [...blocks]; [next[i], next[i + by]] = [next[i + by], next[i]]; setBlocks(next); }} remove={() => setBlocks(blocks.filter((x) => x.id !== b.id))} />)}</ul>
          {rest.length > 0 && <Card className="flex flex-col gap-3 p-4 sm:flex-row"><Select aria-label={tr("Section to add")} value={rest.some((k) => k.type === adding) ? adding : rest[0].type} onChange={(e) => setAdding(e.target.value)}>{rest.map((k) => <option key={k.type} value={k.type}>{tr(k.label)}</option>)}</Select><Button type="button" onClick={() => { const made = newBlock((rest.find((k) => k.type === adding) ?? rest[0]).type), at = blocks.findIndex((b) => b.type === "offers"); setBlocks(at < 0 ? [...blocks, made] : [...blocks.slice(0, at), made, ...blocks.slice(at)]); setAdding(""); }}><Plus /> {tr("Add a section")}</Button></Card>}
          {page.storeId && shop && <GuaranteeCard storeId={page.storeId} value={guarantee} onSaved={setPromised} />}
          <ReviewsCard productId={product.id} onChange={setReviews} />
          <Card className="grid gap-4 p-5">
            <h2 className="font-semibold">{tr("When the link is shared on Facebook or WhatsApp")}</h2>
            <div><Label htmlFor="l-title">{tr("Name of the page")}</Label><Input id="l-title" maxLength={120} value={page.title} onChange={(e) => change({ title: e.target.value })} /></div>
            <div><Label htmlFor="l-share">{tr("Title shown with the link")}</Label><Input id="l-share" maxLength={120} value={page.shareTitle ?? ""} placeholder={page.title} onChange={(e) => change({ shareTitle: e.target.value })} /></div>
            <div><p className="mb-1.5 text-sm font-medium">{tr("Photo shown with the link")}</p><div role="group" aria-label={tr("Photo shown with the link")} className="flex flex-wrap gap-2">{product.images.map((i, n) => { const on = (page.sharePhoto || product.images[0].id) === i.id; return <button key={i.id} type="button" aria-label={tr("Photo {n}", { n: n + 1 })} aria-pressed={on} onClick={() => change({ sharePhoto: i.id })} className={cn("size-14 overflow-hidden rounded-field border-2", on ? "border-accent" : "border-transparent opacity-60")}>{/* eslint-disable-next-line @next/next/no-img-element */}<img src={i.url} alt="" className="size-full object-cover" /></button>; })}</div></div>
          </Card>
          <Reading pageId={page.id} />
        </div>
        <div>
          <Card className="mb-4 p-4">
            <div className="flex items-baseline justify-between gap-3"><h2 className="font-semibold">{tr("Clear page")}</h2>{view === "phone" && length.screens > 0 && <p data-screens={length.screens} className={cn("text-sm font-semibold", length.screens > 5 ? "text-accent-ink" : "text-success")}>{tr("{n} screens", { n: length.screens.toLocaleString(language === "fr" ? "fr-FR" : "en-US") })}</p>}</div>
            {heavy && <p className="mt-2 text-sm">{tr("Long page: fold or remove “{x}” first.", { x: tr(BLOCKS.find((b) => b.type === heavy)?.label ?? "") })}</p>}
            <ul className="mt-2 grid gap-x-4 gap-y-1 text-sm sm:grid-cols-2">{advice.map((a) => <li key={a.label} className={cn("flex items-center gap-2", !a.ok && "text-muted")}>{a.ok ? <Check aria-hidden className="size-4 shrink-0 text-success" /> : <span aria-hidden className="grid size-4 shrink-0 place-items-center">○</span>}{tr(a.label)}<span className="sr-only">{a.ok ? tr("done") : tr("missing")}</span></li>)}</ul>
            <p className="mt-2 text-xs text-muted">{tr("Advice only: you can publish without everything.")}</p>
          </Card>
          <div className="mb-3 flex items-center justify-between gap-3"><h2 className="text-sm font-semibold">{tr("Preview")}</h2><SegmentedFilter<"phone" | "computer"> value={view} onChange={setView} options={[{ value: "phone", label: "Phone" }, { value: "computer", label: "Computer" }]} /></div>
          <div ref={box} className="max-h-[80dvh] overflow-y-auto rounded-card border border-line" tabIndex={0} role="region" aria-label={tr("Preview")}>
            {/* Not clickable: nobody orders from a preview. */}
            <div ref={paper} inert style={{ width: full, zoom: Math.min(1, width / full), "--screen": `${SCREEN}px` } as React.CSSProperties} className="mx-auto">
              <LandingFrame style={page.style ?? "pousse"} language={page.language}>
                <Landing key={`${state.loading}${entry?.storeId}`} preview page={pageAsSeen(page, state, { guarantee, reviews })!} />
              </LandingFrame>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
