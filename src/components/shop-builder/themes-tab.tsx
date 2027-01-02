"use client";

import * as React from "react";
import { ArrowDown, ArrowUp, Eye, EyeOff, Plus, Trash2 } from "lucide-react";
import { useT } from "@/lib/i18n/use-t";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/input";
import type { Product } from "@/lib/products/types";
import type { Storefront } from "@/lib/shop/builder";
import { categorySlug } from "@/lib/shop/labels";
import type { Slide } from "@/lib/shop/types";
import { readyThemes, themeOf, type ThemeId } from "@/lib/themes/registry";
import { cn } from "@/lib/utils";
import { Picture } from "./settings-tabs";

/** Choose a design, look at it with the shop's own products, then put it online. Nothing else of the shop changes. */
export function ThemesTab({ shop, live, trying, busy, products, categories, onTry, onPublish, change, upload }: {
  shop: Storefront; live: ThemeId | ""; trying: ThemeId | "" | null; busy: boolean; products: Product[]; categories: string[];
  onTry: (t: ThemeId | "" | null) => void; onPublish: (t: ThemeId | "") => void; change: (patch: Partial<Storefront> | ((s: Storefront) => Partial<Storefront>)) => void; upload: (file: File, side: number, then: (path: string) => void) => void;
}) {
  const tr = useT();
  const list: { id: ThemeId | ""; name: string; text: string; picture?: string }[] = [...readyThemes.map((t) => ({ id: t.id, name: t.name, text: t.hint, picture: t.hero.phone })), { id: "", name: tr("Earlier design"), text: "The shop as it was before themes" }];
  const shown = trying ?? live;
  const slides = shop.slides;
  // By id and from the latest state: words typed while a picture is on its way are kept.
  const set = (i: number, patch: Partial<Slide>) => { const { id } = slides[i]; change((now) => ({ slides: now.slides.map((s) => (s.id === id ? { ...s, ...patch } : s)) })); };
  const move = (i: number, by: -1 | 1) => { const next = [...slides]; [next[i], next[i + by]] = [next[i + by], next[i]]; change({ slides: next }); };
  return (
    <div className="space-y-4">
      <ul className="grid gap-4 sm:grid-cols-2">
        {list.map((t) => (
          <li key={t.id}><Card className={cn("flex h-full flex-col p-4", shown === t.id && "border-accent")}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {t.picture ? <img src={t.picture} alt="" className="mb-3 aspect-[13/10] w-full rounded-field object-cover" /> : <span className="mb-3 grid aspect-[13/10] w-full place-items-center rounded-field bg-cream text-sm text-muted">{tr("Your current colours and layout")}</span>}
            <div className="flex items-center justify-between gap-3"><h2 className="font-semibold">{t.name}</h2>{live === t.id && <Badge tone="success">{tr("In use")}</Badge>}</div>
            <p className="mt-1 flex-1 text-sm text-muted">{tr(t.text)}</p>
            <div className="mt-3 flex gap-2">
              <Button type="button" size="sm" variant="outline" aria-pressed={shown === t.id} disabled={busy} onClick={() => onTry(t.id === live ? null : t.id)}><Eye /> {tr("Preview")}</Button>
              {live !== t.id && <Button type="button" size="sm" disabled={busy} onClick={() => onPublish(t.id)}>{tr("Use this design")}</Button>}
            </div>
          </Card></li>
        ))}
      </ul>

      {themeOf(shown) && (
        <Card className="p-4 sm:p-5">
          <h2 className="font-semibold">{tr("Home page slideshow")}</h2>
          <p className="mt-1 text-sm text-muted">{tr("1 to 5 pictures. Without any, the theme shows its own picture with your tagline. Save to put your changes online.")}</p>
          <ul className="mt-4 space-y-4">
            {slides.map((s, i) => (
              <li key={s.id} className={cn("rounded-card border border-line p-4", s.hidden && "opacity-70")}>
                <div className="flex items-center gap-1">
                  <p className="flex-1 text-sm font-semibold">{tr("Picture {n}", { n: i + 1 })}{s.hidden && <span className="font-normal text-muted"> · {tr("Hidden")}</span>}</p>
                  <Button type="button" size="sm" variant="ghost" aria-label={tr("Move picture {n} up", { n: i + 1 })} disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp /></Button>
                  <Button type="button" size="sm" variant="ghost" aria-label={tr("Move picture {n} down", { n: i + 1 })} disabled={i === slides.length - 1} onClick={() => move(i, 1)}><ArrowDown /></Button>
                  <Button type="button" size="sm" variant="ghost" aria-label={s.hidden ? tr("Show picture {n}", { n: i + 1 }) : tr("Hide picture {n}", { n: i + 1 })} onClick={() => set(i, { hidden: !s.hidden })}>{s.hidden ? <EyeOff /> : <Eye />}</Button>
                  <Button type="button" size="sm" variant="ghost" aria-label={tr("Delete picture {n}", { n: i + 1 })} onClick={() => change({ slides: slides.filter((x) => x.id !== s.id) })}><Trash2 /></Button>
                </div>
                <div className="mt-3 grid gap-4 sm:grid-cols-2">
                  <Picture label={tr("Phone picture")} hint={tr("About 1170 × 900. Without one, the theme’s picture is used.")} path={s.phone} busy={busy} onPick={(f) => upload(f, 1170, (phone) => set(i, { phone }))} onClear={() => set(i, { phone: "" })} />
                  <Picture label={tr("Computer picture")} hint={tr("About 1600 × 1100. Without one, the phone picture is used.")} path={s.desktop} busy={busy} onPick={(f) => upload(f, 1600, (desktop) => set(i, { desktop }))} onClear={() => set(i, { desktop: "" })} />
                  <div><Label htmlFor={`t-${s.id}`}>{tr("Title")}</Label><Input id={`t-${s.id}`} maxLength={80} value={s.title} onChange={(e) => set(i, { title: e.target.value })} /></div>
                  <div><Label htmlFor={`x-${s.id}`}>{tr("Text")}</Label><Input id={`x-${s.id}`} maxLength={160} value={s.text} placeholder={tr("Optional")} onChange={(e) => set(i, { text: e.target.value })} /></div>
                  <div><Label htmlFor={`b-${s.id}`}>{tr("Button")}</Label><Input id={`b-${s.id}`} maxLength={30} value={s.button} placeholder={tr("Optional")} onChange={(e) => set(i, { button: e.target.value })} /></div>
                  <div><Label htmlFor={`l-${s.id}`}>{tr("The button opens")}</Label><Select id={`l-${s.id}`} value={s.link} onChange={(e) => set(i, { link: e.target.value })}><option value="products">{tr("All products")}</option>{categories.map((c) => <option key={c} value={`c/${categorySlug(c)}`}>{tr(c)}</option>)}{products.map((p) => <option key={p.id} value={`products/${p.slug}`}>{p.name}</option>)}<option value="info">{tr("Delivery and returns")}</option></Select></div>
                </div>
              </li>
            ))}
          </ul>
          {slides.length < 5 && <Button type="button" variant="outline" className="mt-4" disabled={busy} onClick={() => change({ slides: [...slides, { id: crypto.randomUUID(), phone: "", desktop: "", title: "", text: "", button: "", link: "products" }] })}><Plus /> {tr("Add a picture")}</Button>}
        </Card>
      )}
    </div>
  );
}
