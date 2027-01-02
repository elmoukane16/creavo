"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowDown, ArrowUp, Eye, EyeOff, Plus, Trash2 } from "lucide-react";
import { useT } from "@/lib/i18n/use-t";
import { Landing } from "@/components/themes/landing/landing";
import { LandingFrame } from "@/components/themes/landing/landing-frame";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { SegmentedFilter } from "@/components/ui/tabs";
import { BLOCKS, isEmpty, landingProblems, newBlock, type Block, type BlockItem, type BlockType } from "@/lib/landing/blocks";
import type { Product } from "@/lib/products";
import { PAGE_LANGUAGES, type LandingPage, type PageLanguage } from "@/lib/storefront/types";
import { readyThemes, type ThemeId } from "@/lib/themes/registry";
import { cn } from "@/lib/utils";
import type { useShopProduct } from "./use-shop-product";

export type ShopProductState = ReturnType<typeof useShopProduct>;
export const problemsOf = (page: LandingPage, s: ShopProductState) => landingProblems(page.blocks ?? [], { storeId: page.storeId, shop: s.shop, onSale: s.onSale });

function Photos({ product, value, onChange, label }: { product: Product; value?: string; onChange: (id: string) => void; label: string }) {
  const tr = useT();
  if (!product.images.length) return <p className="text-sm text-muted">{tr("This product has no photo yet.")}</p>;
  return <div role="group" aria-label={label} className="flex flex-wrap gap-2">{product.images.map((i, n) => <button key={i.id} type="button" aria-label={tr("Photo {n}", { n: n + 1 })} aria-pressed={value === i.id} onClick={() => onChange(value === i.id ? "" : i.id)} className={cn("size-14 overflow-hidden rounded-field border-2", value === i.id ? "border-accent" : "border-transparent opacity-60 hover:opacity-100")}>{/* eslint-disable-next-line @next/next/no-img-element */}<img src={i.url} alt="" className="size-full object-cover" /></button>)}</div>;
}

const WORDS: Partial<Record<BlockType, { title?: string; text?: string; button?: string; item?: [string, string] }>> = {
  hero: { title: "Title", text: "One line under the title", button: "Button" }, form: { title: "Title of the form", button: "Button" }, photo: { text: "Text under the photo" },
  benefits: { title: "Title", item: ["Benefit", "In a few words"] }, steps: { title: "Title", item: ["Step", "In a few words"] }, box: { title: "Title", item: ["What is inside", "Detail"] },
  compare: { title: "Title", item: ["Label", "Text"] }, faq: { title: "Title", item: ["Question", "Answer"] }, variants: { title: "Title" }, offers: { title: "Title" },
};

function BlockCard({ b, product, first, last, set, move, remove }: { b: Block; product: Product; first: boolean; last: boolean; set: (patch: Partial<Block>) => void; move: (by: -1 | 1) => void; remove: () => void }) {
  const tr = useT();
  const kind = BLOCKS.find((k) => k.type === b.type)!, words = WORDS[b.type] ?? {}, items = b.items ?? [];
  const setItem = (i: number, patch: Partial<BlockItem>) => set({ items: items.map((x, n) => (n === i ? { ...x, ...patch } : x)) });
  const name = tr(kind.label), empty = isEmpty(b);
  return (
    <li className={cn("rounded-card border border-line bg-surface", b.hidden && "opacity-70")}>
      <details>
        <summary className="flex min-h-14 cursor-pointer items-center gap-2 px-4"><span className="min-w-0 flex-1"><span className="block text-sm font-semibold">{name}</span><span className={cn("block truncate text-xs", empty && !b.hidden ? "text-accent-ink" : "text-muted")}>{b.hidden ? tr("Hidden") : empty ? tr("To complete: buyers do not see it yet") : tr(kind.hint)}</span></span></summary>
        <div className="space-y-4 border-t border-line p-4">
          {words.title && <div><Label htmlFor={`${b.id}-t`}>{tr(words.title)}</Label><Input id={`${b.id}-t`} maxLength={120} value={b.title ?? ""} placeholder={b.type === "hero" ? undefined : tr("Optional")} onChange={(e) => set({ title: e.target.value })} /></div>}
          {words.text && <div><Label htmlFor={`${b.id}-x`}>{tr(words.text)}</Label><Input id={`${b.id}-x`} maxLength={160} value={b.text ?? ""} onChange={(e) => set({ text: e.target.value })} /></div>}
          {words.button && <div><Label htmlFor={`${b.id}-b`}>{tr(words.button)}</Label><Input id={`${b.id}-b`} maxLength={30} value={b.button ?? ""} placeholder={tr("Optional")} onChange={(e) => set({ button: e.target.value })} /></div>}
          {(b.type === "hero" || b.type === "photo") && <Photos product={product} value={b.photo} label={tr("Photo")} onChange={(photo) => set({ photo })} />}
          {b.type === "variants" && <p className="text-sm text-muted">{tr("Set them on the product’s page.")} <Link href={`/products/${product.id}`} className="underline underline-offset-2">{tr("Open the product")}</Link></p>}
          {words.item && items.map((x, i) => (
            <fieldset key={i} className="space-y-2 rounded-field border border-line p-3">
              <legend className="px-1 text-xs text-muted">{b.type === "compare" ? (i ? tr("With") : tr("Without")) : `${tr(words.item![0])} ${i + 1}`}</legend>
              <Input aria-label={`${tr(words.item![0])} ${i + 1}`} placeholder={tr(words.item![0])} maxLength={120} value={x.title} onChange={(e) => setItem(i, { title: e.target.value })} />
              <Textarea aria-label={`${tr(words.item![1])} ${i + 1}`} placeholder={tr(words.item![1])} maxLength={600} value={x.text} className="min-h-16" onChange={(e) => setItem(i, { text: e.target.value })} />
              {b.type === "steps" && <Photos product={product} value={x.photo} label={`${tr("Photo")} ${i + 1}`} onChange={(photo) => setItem(i, { photo })} />}
              {b.type !== "compare" && <Button type="button" size="sm" variant="ghost" aria-label={`${tr("Remove")} ${i + 1}`} onClick={() => set({ items: items.filter((_, n) => n !== i) })}><Trash2 /> {tr("Remove")}</Button>}
            </fieldset>
          ))}
          {words.item && b.type !== "compare" && items.length < (kind.items ?? 6) && <Button type="button" size="sm" variant="outline" onClick={() => set({ items: [...items, { title: "", text: "" }] })}><Plus /> {tr("Add")}</Button>}
        </div>
      </details>
      <div className="flex justify-end gap-1 border-t border-line px-2 py-1">
        <Button type="button" size="sm" variant="ghost" aria-label={tr("Move {label} up", { label: name })} disabled={first} onClick={() => move(-1)}><ArrowUp /></Button>
        <Button type="button" size="sm" variant="ghost" aria-label={tr("Move {label} down", { label: name })} disabled={last} onClick={() => move(1)}><ArrowDown /></Button>
        {!kind.fixed && <Button type="button" size="sm" variant="ghost" aria-label={b.hidden ? tr("Show {label}", { label: name }) : tr("Hide {label}", { label: name })} onClick={() => set({ hidden: !b.hidden })}>{b.hidden ? <EyeOff /> : <Eye />}</Button>}
        {!kind.fixed && <Button type="button" size="sm" variant="ghost" aria-label={tr("Remove {x}", { x: name })} onClick={remove}><Trash2 /></Button>}
      </div>
    </li>
  );
}

/** The blocks of a new landing page beside its live preview. Saving and publishing stay with the page around it. */
export function LandingEditor({ page, state, change }: { page: LandingPage; state: ShopProductState; change: (patch: Partial<LandingPage>) => void }) {
  const tr = useT();
  const [view, setView] = React.useState<"phone" | "computer">("phone");
  const [adding, setAdding] = React.useState("");
  const box = React.useRef<HTMLDivElement>(null);
  const [width, setWidth] = React.useState(390);
  React.useEffect(() => { const o = new ResizeObserver(([e]) => setWidth(e.contentRect.width)); if (box.current) o.observe(box.current); return () => o.disconnect(); }, [state.loading]);
  const { product, store, shop, entry, view: seen } = state;
  const blocks = page.blocks ?? [];
  const setBlocks = (next: Block[]) => change({ blocks: next });
  if (!product || !seen) return state.error ? <p role="alert" className="text-sm text-danger">{tr(state.error)}</p> : <Skeleton className="h-96" />;
  const problems = state.loading ? [] : problemsOf(page, state);
  const rest = BLOCKS.filter((k) => k.type === "photo" || !blocks.some((b) => b.type === k.type));
  const full = view === "phone" ? 390 : 1200;
  const currency = store?.currency ?? product.currency;
  return (
    <>
      {page.status !== "published" && problems.length > 0 && <Card className="mb-6 p-5"><h2 className="text-sm font-semibold">{tr("Before you can publish")}</h2><ul className="mt-2 list-disc space-y-1 pl-5 text-sm">{problems.map((m) => <li key={m}>{tr(m)}</li>)}</ul>{page.storeId && !state.onSale && <Link href={`/stores/${page.storeId}/shop`} className="mt-3 inline-flex min-h-11 items-center text-sm underline underline-offset-4">{tr("Open the sales site")}</Link>}</Card>}
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_420px]">
        <div className="min-w-0 space-y-4">
          <Card className="grid gap-4 p-5 sm:grid-cols-2">
            <div><Label htmlFor="l-store">{tr("Store")}</Label><Select id="l-store" value={page.storeId ?? ""} onChange={(e) => change({ storeId: e.target.value || null })}><option value="">{tr("Choose a store")}</option>{state.stores.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></div>
            <div><Label htmlFor="l-style">{tr("Style")}</Label><Select id="l-style" value={page.style} onChange={(e) => change({ style: e.target.value as ThemeId })}>{readyThemes.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</Select></div>
            <div><Label htmlFor="l-slug">{tr("Page address (after /p/)")}</Label><Input id="l-slug" maxLength={80} value={page.slug} onChange={(e) => change({ slug: e.target.value.toLowerCase().replace(/\s+/g, "-") })} />{page.status === "published" && <p className="mt-1 text-xs text-muted">{tr("Changing it breaks links you already shared.")}</p>}</div>
            <div><Label htmlFor="l-language">{tr("Page language")}</Label><Select id="l-language" value={page.language} onChange={(e) => change({ language: e.target.value as PageLanguage })}>{PAGE_LANGUAGES.map((l) => <option key={l.id} value={l.id}>{tr(l.label)}</option>)}</Select></div>
            {page.storeId && entry && <Link href={`/stores/${page.storeId}/offers/${product.id}`} className="inline-flex min-h-11 items-center text-sm underline underline-offset-4 sm:col-span-2">{tr("Price, variants and offers come from the shop: change them there")}</Link>}
          </Card>
          <ul className="space-y-3">{blocks.map((b, i) => <BlockCard key={b.id} b={b} product={product} first={i === 0} last={i === blocks.length - 1} set={(patch) => setBlocks(blocks.map((x) => (x.id === b.id ? { ...x, ...patch } : x)))} move={(by) => { const next = [...blocks]; [next[i], next[i + by]] = [next[i + by], next[i]]; setBlocks(next); }} remove={() => setBlocks(blocks.filter((x) => x.id !== b.id))} />)}</ul>
          {rest.length > 0 && blocks.length < 20 && (
            <Card className="flex flex-col gap-3 p-4 sm:flex-row"><Select aria-label={tr("Section to add")} value={adding || rest[0].type} onChange={(e) => setAdding(e.target.value)}>{rest.map((k) => <option key={k.type} value={k.type}>{tr(k.label)}</option>)}</Select><Button type="button" onClick={() => { setBlocks([...blocks, newBlock((rest.find((k) => k.type === adding) ?? rest[0]).type)]); setAdding(""); }}><Plus /> {tr("Add a section")}</Button></Card>
          )}
          <Card className="grid gap-4 p-5">
            <h2 className="text-sm font-semibold">{tr("When the link is shared on Facebook or WhatsApp")}</h2>
            <div><Label htmlFor="l-title">{tr("Name of the page")}</Label><Input id="l-title" maxLength={120} value={page.title} onChange={(e) => change({ title: e.target.value })} /></div>
            <div><Label htmlFor="l-share">{tr("Title shown with the link")}</Label><Input id="l-share" maxLength={120} value={page.shareTitle ?? ""} placeholder={page.title} onChange={(e) => change({ shareTitle: e.target.value })} /></div>
            <div><p className="mb-1.5 text-sm font-medium">{tr("Photo shown with the link")}</p><Photos product={product} value={page.sharePhoto || product.images[0]?.id} label={tr("Photo shown with the link")} onChange={(sharePhoto) => change({ sharePhoto })} /></div>
          </Card>
        </div>
        <div>
          <div className="mb-3 flex items-center justify-between gap-3"><h2 className="text-sm font-semibold">{tr("Preview")}</h2><SegmentedFilter<"phone" | "computer"> value={view} onChange={setView} options={[{ value: "phone", label: "Phone" }, { value: "computer", label: "Computer" }]} /></div>
          <div ref={box} className="max-h-[80dvh] overflow-y-auto rounded-card border border-line" tabIndex={0} role="region" aria-label={tr("Preview")}>
            {/* Not clickable: nobody orders from a preview. */}
            <div inert style={{ width: full, zoom: Math.min(1, width / full) }} className="mx-auto">
              <LandingFrame style={page.style ?? "pousse"} language={page.language}>
                <Landing key={`${state.loading}${entry?.storeId}`} preview page={{ slug: page.slug, template: "routine", style: page.style ?? "pousse", language: page.language, title: page.title, shareTitle: "", sharePhoto: "", blocks, photos: seen.photos, product: seen.product,
                  shop: { slug: shop?.slug ?? "preview", name: store?.name ?? "", currency, country: store?.country, language: page.language, tagline: "", about: "", accent: "#000000", layout: "classic", sections: [], logoPath: "", coverPath: "", phone: shop?.phone ?? "", whatsapp: shop?.whatsapp ?? "", deliveryNote: "", returnsNote: "", categories: [] } }} />
              </LandingFrame>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
