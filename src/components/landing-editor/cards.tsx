"use client";

import * as React from "react";
import { Eye, EyeOff, Loader2, Plus } from "lucide-react";
import { useT } from "@/lib/i18n/use-t";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { dotOf } from "@/lib/shop/choices";
import { colorOfPhoto, cutPhoto } from "@/lib/landing/photo";
import { paletteOf, type Detected, type Mood, type Palette } from "@/lib/landing/palette";
import { addReview, hideReview, listReviews, saveGuarantee, type OwnReview } from "@/lib/landing/repository";
import type { Guarantee } from "@/lib/landing/words";
import type { LandingPage } from "@/lib/storefront/types";
import { cn } from "@/lib/utils";
import type { ShopProductState } from "./use-shop-product";

const MOODS: { id: Mood; label: string }[] = [{ id: "soft", label: "Soft" }, { id: "vivid", label: "Bright" }, { id: "deep", label: "Deep" }];

/** The page's colours, from the product's own. Worked out here once, then kept with the page. */
export function ColorsCard({ page, state, change }: { page: LandingPage; state: ShopProductState; change: (patch: Partial<LandingPage>) => void }) {
  const tr = useT();
  const product = state.product!, palette = page.palette ?? {}, photo = page.blocks?.find((b) => b.type === "hero")?.photo || product.images[0]?.id;
  const image = product.images.find((i) => i.id === photo) ?? product.images[0];
  const [found, setFound] = React.useState<(Detected & { photo: string }) | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [problem, setProblem] = React.useState("");
  const fresh = !palette.source;
  const colours = [...new Set((state.view?.product.variants ?? []).map((v) => v.color).filter(Boolean))];
  const mood = palette.mood ?? "soft";

  const use = (color: string, source: "auto" | "hand", nextMood: Mood = mood): Palette => ({ ...palette, source, color, mood: nextMood, tokens: paletteOf(color, nextMood), ...(palette.byColor && { byColor: Object.fromEntries(Object.entries(palette.byColor).map(([name, t]) => [name, t])) }) });
  React.useEffect(() => {
    if (!image?.url) return;
    let open = true;
    (async () => {
      setBusy(true); setProblem("");
      try {
        const detected = await colorOfPhoto(image.url);
        if (!open) return;
        setFound({ ...detected, photo: image.id });
        // A new page starts in the colour of its product. A page that already has colours only gets a proposal.
        const cut = page.cutouts?.[image.id] ?? await cutPhoto(image.url, page.id, image.id).catch(() => null);
        if (!open) return;
        change({ ...(fresh && { palette: use(detected.color, "auto") }), ...(cut && !page.cutouts?.[image.id] && { cutouts: { ...page.cutouts, [image.id]: cut } }) });
      } catch { if (open) setProblem("The photo could not be read. Choose a colour by hand."); } finally { if (open) setBusy(false); }
    })();
    return () => { open = false; };
  }, [image?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  async function followChoice(on: boolean) {
    if (!on) { const { byColor: _, ...rest } = palette; return change({ palette: rest }); }
    setBusy(true);
    const sets: NonNullable<Palette["byColor"]> = {};
    for (const name of colours) {
      const v = state.view!.product.variants!.find((x) => x.color === name), own = v?.photo != null ? product.images[v.photo] : undefined;
      const seen = own?.url ? await colorOfPhoto(own.url).catch(() => null) : null;
      const color = seen && seen.kind !== "neutral" ? seen.color : dotOf(name) ?? seen?.color;
      if (color) sets[name] = paletteOf(color, mood);
    }
    setBusy(false);
    change({ palette: { ...palette, byColor: sets } });
  }
  const swatch = (hex: string, text: string, on: boolean, pick: () => void) => <button key={text + hex} type="button" aria-label={text} aria-pressed={on} onClick={pick} style={{ backgroundColor: hex }} className={cn("size-11 rounded-full border border-line", on && "ring-2 ring-ink ring-offset-2 ring-offset-surface")} />;
  return (
    <Card className="space-y-4 p-5">
      <div className="flex items-center justify-between gap-3"><h2 className="font-semibold">{tr("Colours of the page")}</h2>{busy && <Loader2 className="size-4 animate-spin" />}</div>
      {problem && <p role="alert" className="text-sm text-danger">{tr(problem)}</p>}
      {found && <div className="flex flex-wrap items-center gap-3 text-sm"><span aria-hidden className="size-8 rounded-full border border-line" style={{ background: found.color }} /><p className="min-w-0 flex-1">{found.kind === "neutral" ? tr("This product is white, black or grey: here is a neutral palette.") : found.kind === "many" ? tr("This product has several colours. Choose the one you prefer.") : tr("Colour found on your product.")}</p>
        {palette.source && palette.color !== found.color && <Button type="button" size="sm" variant="outline" onClick={() => change({ palette: use(found.color, "auto") })}>{tr("Use this colour")}</Button>}</div>}
      <div role="radiogroup" aria-label={tr("Mood")} className="grid grid-cols-3 gap-2">{MOODS.map((m) => { const t = paletteOf(palette.color ?? found?.color ?? "#3a3a38", m.id); return <button key={m.id} type="button" role="radio" aria-checked={palette.source !== "theme" && mood === m.id} onClick={() => change({ palette: use(palette.color ?? found?.color ?? "#3a3a38", palette.source === "hand" ? "hand" : "auto", m.id) })} className={cn("overflow-hidden rounded-field border text-sm", palette.source !== "theme" && mood === m.id ? "border-accent" : "border-line")}><span aria-hidden className="flex h-14 items-end justify-center pb-2" style={{ background: `linear-gradient(${t.top}, ${t.paper})` }}><span className="h-4 w-12 rounded-full" style={{ background: t.buttonA }} /></span><span className="block min-h-9 py-2">{tr(m.label)}</span></button>; })}</div>
      <details><summary className="flex min-h-11 cursor-pointer items-center text-sm underline underline-offset-4">{tr("Not the right colour?")}</summary>
        <div className="flex flex-wrap items-center gap-2 pt-2">{(found?.found ?? []).map((c, i) => swatch(c, tr("Colour {n}", { n: i + 1 }), palette.color === c, () => change({ palette: use(c, "hand") })))}<label className="flex min-h-11 items-center gap-2 text-sm">{tr("Your own")} <input type="color" value={palette.color ?? "#3a3a38"} onChange={(e) => change({ palette: use(e.target.value.toLowerCase(), "hand") })} className="h-11 w-14 rounded-field border border-line bg-surface p-1" /></label>
          <Button type="button" size="sm" variant="outline" aria-pressed={palette.source === "theme"} onClick={() => change({ palette: { source: "theme" } })}>{tr("Colours of the theme")}</Button></div></details>
      {colours.length > 1 && palette.source !== "theme" && <label className="flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" checked={!!palette.byColor} disabled={busy} onChange={(e) => void followChoice(e.target.checked)} className="size-4 accent-[var(--color-accent)]" />{tr("The page changes with the chosen colour")}</label>}
    </Card>
  );
}

const PROMISES: { key: Exclude<keyof Guarantee, "exchange">; label: string }[] = [{ key: "cod", label: "The buyer pays on delivery" }, { key: "open", label: "They may open the parcel before paying" }, { key: "damaged", label: "They do not pay for a damaged product" }, { key: "whatsapp", label: "You answer on WhatsApp" }];
/** What the merchant really accepts. It belongs to the shop: the same promises stand in its conditions. */
export function GuaranteeCard({ storeId, value, onSaved }: { storeId: string; value: Guarantee; onSaved: (g: Guarantee) => void }) {
  const tr = useT();
  const [error, setError] = React.useState("");
  const set = async (next: Guarantee) => { setError(""); onSaved(next); try { await saveGuarantee(storeId, next); } catch (e) { onSaved(value); setError(e instanceof Error ? e.message : "Could not save. Try again."); } };
  return (
    <Card className="p-5">
      <h2 className="font-semibold">{tr("Your guarantee")}</h2><p className="mt-1 text-sm text-muted">{tr("Tick only what you really accept. It applies to the whole shop at once, and shows in its conditions.")}</p>
      {error && <p role="alert" className="mt-2 text-sm text-danger">{tr(error)}</p>}
      <ul className="mt-3">{PROMISES.map(({ key, label }) => <li key={key}><label className="flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" checked={!!value[key]} onChange={(e) => void set({ ...value, [key]: e.target.checked })} className="size-4 accent-[var(--color-accent)]" />{tr(label)}</label></li>)}
        <li className="flex min-h-11 items-center gap-3 text-sm"><Label htmlFor="exchange" className="mb-0 font-normal">{tr("Exchange possible within")}</Label><Select id="exchange" value={String(value.exchange ?? 0)} onChange={(e) => void set({ ...value, exchange: Number(e.target.value) })} className="w-36"><option value="0">{tr("No exchange")}</option>{[3, 7, 14, 30].map((d) => <option key={d} value={d}>{tr("{n} days", { n: d })}</option>)}</Select></li></ul>
    </Card>
  );
}

/** Real reviews only. Words cannot be edited, here or anywhere. */
export function ReviewsCard({ productId, onChange }: { productId: string; onChange: (list: OwnReview[]) => void }) {
  const tr = useT();
  const [list, setList] = React.useState<OwnReview[] | null>(null);
  const [adding, setAdding] = React.useState(false);
  const [error, setError] = React.useState("");
  const load = React.useCallback(async () => { try { const found = await listReviews(productId); setList(found); onChange(found); } catch (e) { setError(e instanceof Error ? e.message : ""); setList([]); } }, [productId]); // eslint-disable-line react-hooks/exhaustive-deps
  React.useEffect(() => { void load(); }, [load]);
  async function add(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const d = new FormData(e.currentTarget), get = (k: string) => String(d.get(k) ?? "");
    setError("");
    try { await addReview({ productId, rating: Number(get("rating")), body: get("body"), firstName: get("name"), city: get("city") }); setAdding(false); await load(); } catch (x) { setError(x instanceof Error ? x.message : "Could not save. Try again."); }
  }
  return (
    <Card className="p-5">
      <h2 className="font-semibold">{tr("Customer reviews")}</h2>
      {list?.length === 0 && <p className="mt-1 text-sm text-muted">{tr("None yet, so this part is hidden. Ask your delivered customers: open a delivered order and choose “Copy the review link”.")}</p>}
      {!!list?.length && <><p className="mt-1 text-sm text-muted">{tr("The score shows from 5 reviews. Hiding one does not change it.")}</p><ul className="mt-3 divide-y divide-line">{list.map((r) => <li key={r.id} className={cn("flex items-start gap-3 py-3 text-sm", r.hidden && "opacity-60")}><div className="min-w-0 flex-1"><p className="font-medium">{r.rating}/5 · {[r.firstName, r.city].filter(Boolean).join(", ")}<span className="font-normal text-muted"> · {r.source === "link" ? tr("Delivered order") : tr("Added by you")}</span></p><p className="mt-0.5">{r.body}</p></div><Button type="button" size="sm" variant="ghost" aria-label={r.hidden ? tr("Show the review of {x}", { x: r.firstName }) : tr("Hide the review of {x}", { x: r.firstName })} onClick={() => void hideReview(r.id, !r.hidden).then(load, (e: Error) => setError(e.message))}>{r.hidden ? <EyeOff /> : <Eye />}</Button></li>)}</ul></>}
      {error && <p role="alert" className="mt-2 text-sm text-danger">{tr(error)}</p>}
      {!adding ? <Button type="button" size="sm" variant="outline" className="mt-3" onClick={() => setAdding(true)}><Plus /> {tr("Add a review received on WhatsApp")}</Button> : (
        <form onSubmit={add} className="mt-4 grid gap-3 sm:grid-cols-3">
          <div><Label htmlFor="r-name">{tr("First name")}</Label><Input id="r-name" name="name" required maxLength={40} /></div><div><Label htmlFor="r-city">{tr("City")}</Label><Input id="r-city" name="city" maxLength={80} /></div>
          <div><Label htmlFor="r-rating">{tr("Score")}</Label><Select id="r-rating" name="rating" defaultValue=""><option value="" disabled>{tr("Choose")}</option>{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n}/5</option>)}</Select></div>
          <div className="sm:col-span-3"><Label htmlFor="r-body">{tr("Their exact words")}</Label><Textarea id="r-body" name="body" required minLength={2} maxLength={600} /></div>
          <label className="flex items-start gap-3 text-sm sm:col-span-3"><input type="checkbox" required className="mt-0.5 size-4 accent-[var(--color-accent)]" />{tr("The customer agreed that I publish it with their first name and city.")}</label>
          <div className="flex gap-2 sm:col-span-3"><Button type="submit">{tr("Add")}</Button><Button type="button" variant="outline" onClick={() => setAdding(false)}>{tr("Cancel")}</Button></div>
        </form>
      )}
    </Card>
  );
}
