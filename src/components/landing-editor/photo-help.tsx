"use client";

import * as React from "react";
import { Lightbulb, Package } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useT } from "@/lib/i18n/use-t";
import { withParcelPhoto } from "@/lib/landing/blocks";
import { colorName, NEUTRAL, paletteOf, type Mood } from "@/lib/landing/palette";
import { readPhoto, type PhotoRead } from "@/lib/landing/photo";
import type { Product } from "@/lib/products";
import type { LandingPage } from "@/lib/storefront/types";
import { cn } from "@/lib/utils";

/** What each photo of the product shows, read on this device. One after the other, so an old phone stays usable. */
export function usePhotoReads(product: Product | null): Record<string, PhotoRead> {
  const [reads, setReads] = React.useState<Record<string, PhotoRead>>({}), images = product?.images, key = images?.map((i) => i.id).join();
  React.useEffect(() => {
    let open = true;
    void (async () => { for (const i of images ?? []) { if (!open || !i.url) return; const r = await readPhoto(i.url).catch(() => null); if (open && r) setReads((all) => ({ ...all, [i.id]: r })); } })();
    return () => { open = false; };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return reads;
}

/** "Not the right colour?": every colour seen, and a neutral one, each a single tap away. Shown as the page would look. */
export function PaletteChoice({ found, value, mood = "soft", onPick }: { found: string[]; value?: string; mood?: Mood; onPick: (color: string) => void }) {
  const tr = useT();
  return (
    <div role="group" aria-label={tr("Not the right colour?")} className="grid grid-cols-[repeat(auto-fill,minmax(4.5rem,1fr))] gap-2">{[...new Set([...found, NEUTRAL])].map((c) => {
      const t = paletteOf(c, mood), on = value === c, said = tr(colorName(c)), name = c === NEUTRAL ? tr("Neutral") : said[0].toUpperCase() + said.slice(1);
      return <button key={c} type="button" data-palette={c} aria-pressed={on} onClick={() => onPick(c)} className={cn("overflow-hidden rounded-field border-2 text-xs", on ? "border-accent" : "border-line")}><span aria-hidden className="flex h-12 items-end justify-center pb-2" style={{ background: `linear-gradient(${t.top}, ${t.paper})` }}><span className="h-4 w-10 rounded-full" style={{ background: t.buttonA }} /></span><span className="block py-1.5">{name}</span></button>;
    })}</div>
  );
}

/** Simple advice about the photos, and the one that shows what is in the parcel. Nothing is changed without a tap. */
export function PhotoTips({ page, product, reads, choices, change }: { page: LandingPage; product: Product; reads: Record<string, PhotoRead>; choices: string[]; change: (patch: Partial<LandingPage>) => void }) {
  const tr = useT();
  const main = page.blocks?.find((b) => b.type === "hero")?.photo || product.images[0]?.id, scene = reads[main ?? ""]?.scene;
  const used = new Set((page.blocks ?? []).flatMap((b) => [b.type === "box" ? b.photo : undefined, ...(b.type === "more" ? (b.items ?? []).map((i) => i.photo) : [])]).filter(Boolean));
  const parcel = product.images.find((i) => reads[i.id]?.scene.kind === "several" && !used.has(i.id));
  const [asking, setAsking] = React.useState(false);
  const use = (shows?: string) => { change({ blocks: withParcelPhoto(page.blocks ?? [], parcel!.id, page.language, shows) }); setAsking(false); };
  if (!parcel && scene?.kind !== "busy") return null;
  return (
    <div className="space-y-3">
      {scene?.kind === "busy" && <p data-tip="busy" className="flex items-start gap-3 rounded-field bg-cream p-3 text-sm"><Lightbulb aria-hidden className="mt-0.5 size-4 shrink-0" /><span><strong className="block font-semibold">{tr("Place the product alone on a light background.")}</strong>{tr("This photo is kept whole, in a frame.")}</span></p>}
      {parcel && <div data-tip="parcel" className="rounded-field bg-cream p-3 text-sm">
        <div className="flex items-start gap-3">{/* eslint-disable-next-line @next/next/no-img-element */}<img src={parcel.url} alt="" className="size-14 shrink-0 rounded-field object-cover" /><p className="min-w-0 flex-1">{tr("This photo shows several things. Use it for “What is in the parcel”?")}</p></div>
        {!asking ? <Button type="button" size="sm" variant="outline" className="mt-2" onClick={() => (choices.length ? setAsking(true) : use())}><Package /> {tr("Use it")}</Button>
          : <div className="mt-2"><p className="mb-1.5 font-medium">{tr("Which one does it show?")}</p><div className="flex flex-wrap gap-2">{choices.map((c) => <Button key={c} type="button" size="sm" variant="outline" onClick={() => use(c)}>{c}</Button>)}</div></div>}
      </div>}
    </div>
  );
}
