"use client";

import * as React from "react";
import { ArrowDown, ArrowUp, ImagePlus, Trash2 } from "lucide-react";
import { useT } from "@/lib/i18n/use-t";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import type { Storefront } from "@/lib/shop/builder";
import { isReadableAccent } from "@/lib/shop/colors";
import { mediaUrl } from "@/lib/shop/links";
import { SHOP_LAYOUTS, SHOP_SECTIONS, type ShopSection } from "@/lib/shop/types";
import { PriceInput } from "@/components/offers/rule-card";
import { PAGE_LANGUAGES, type PageLanguage } from "@/lib/storefront/types";
import { cn } from "@/lib/utils";

type Change = (patch: Partial<Storefront>) => void;
const ACCENTS = [["#b8470f", "Terracotta"], ["#171717", "Black"], ["#1d4ed8", "Blue"], ["#166534", "Green"], ["#9d174d", "Raspberry"], ["#6d28d9", "Violet"]] as const;

export function Picture({ label, hint, path, busy, onPick, onClear }: { label: string; hint: string; path: string; busy: boolean; onPick: (f: File) => void; onClear: () => void }) {
  const tr = useT();
  const input = React.useRef<HTMLInputElement>(null);
  return (
    <div>
      <p className="mb-1.5 text-sm font-medium">{tr(label)}</p>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {path && <img src={mediaUrl(path)} alt="" className="mb-2 h-24 max-w-full rounded-field border border-line object-contain" />}
      <div className="flex gap-2">
        <Button type="button" variant="outline" size="sm" disabled={busy} aria-label={`${path ? "Replace" : "Choose"} ${label.toLowerCase()}`} onClick={() => input.current?.click()}><ImagePlus /> {path ? tr("Replace") : tr("Choose photo")}</Button>
        {path && <Button type="button" variant="ghost" size="sm" disabled={busy} aria-label={tr("Remove {x}", { x: tr(label).toLowerCase() })} onClick={onClear}><Trash2 /></Button>}
      </div>
      <p className="mt-1.5 text-xs text-muted">{tr(hint)}</p>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) onPick(f); }} />
    </div>
  );
}

export function DesignTab({ themed, shop, change, busy, onPicture }: { /** The theme sets the layout and the colours. */ themed: boolean; shop: Storefront; change: Change; busy: boolean; onPicture: (kind: "logo" | "cover", file: File | null) => void }) {
  const tr = useT();
  const order = [...shop.sections, ...SHOP_SECTIONS.map((s) => s.id).filter((id) => !shop.sections.includes(id))];
  const move = (id: ShopSection, by: -1 | 1) => {
    const list = [...shop.sections];
    const i = list.indexOf(id);
    [list[i], list[i + by]] = [list[i + by], list[i]];
    change({ sections: list });
  };
  return (
    <div className="space-y-4">
      <Card className="grid gap-5 p-5 sm:grid-cols-2">
        <Picture label={tr("Logo")} hint={tr("Shown at the top of every page")} path={shop.logoPath} busy={busy} onPick={(f) => onPicture("logo", f)} onClear={() => onPicture("logo", null)} />
        <Picture label={tr("Cover photo")} hint={tr("The first thing buyers see")} path={shop.coverPath} busy={busy} onPick={(f) => onPicture("cover", f)} onClear={() => onPicture("cover", null)} />
      </Card>
      {!themed && <Card className="space-y-5 p-5">
        <fieldset>
          <legend className="mb-2 text-sm font-medium">{tr("Layout")}</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {SHOP_LAYOUTS.map((l) => (
              <label key={l.id} className={cn("flex min-h-11 items-center gap-3 rounded-field border px-3 py-2 text-sm", shop.layout === l.id ? "border-ink" : "border-line")}>
                <input type="radio" name="layout" checked={shop.layout === l.id} onChange={() => change({ layout: l.id })} className="size-4 accent-accent-ink" />
                <span><span className="block font-medium">{tr(l.label)}</span><span className="text-xs text-muted">{tr(l.hint)}</span></span>
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="mb-2 text-sm font-medium">{tr("Colour of buttons")}</legend>
          <div className="flex flex-wrap items-center gap-2">
            {ACCENTS.map(([hex, name]) => <button key={hex} type="button" aria-label={name} aria-pressed={shop.accent === hex} onClick={() => change({ accent: hex })} style={{ backgroundColor: hex }} className={cn("size-11 rounded-full", shop.accent === hex && "ring-2 ring-ink ring-offset-2")} />)}
            <label className="flex min-h-11 items-center gap-2 text-sm">{tr("Your own")} <input type="color" value={shop.accent} onChange={(e) => change({ accent: e.target.value.toLowerCase() })} className="h-11 w-14 rounded-field border border-line bg-surface p-1" /></label>
          </div>
          {!isReadableAccent(shop.accent) && <p role="alert" className="mt-2 text-sm text-danger">{tr("White text on this colour is hard to read. Choose a darker one.")}</p>}
        </fieldset>
      </Card>}
      <Card className="p-5">
        <p className="mb-2 text-sm font-semibold">{tr("Homepage sections")}</p>
        <ul>
          {order.map((id) => {
            const label = SHOP_SECTIONS.find((s) => s.id === id)!.label;
            const i = shop.sections.indexOf(id);
            return (
              <li key={id} className="flex items-center gap-1 py-1">
                <span className="flex-1 text-sm">{tr(label)}</span>
                {i >= 0 && <>
                  <Button type="button" size="sm" variant="ghost" aria-label={tr("Move {label} up", { label: tr(label) })} disabled={i === 0} onClick={() => move(id, -1)}><ArrowUp /></Button>
                  <Button type="button" size="sm" variant="ghost" aria-label={tr("Move {label} down", { label: tr(label) })} disabled={i === shop.sections.length - 1} onClick={() => move(id, 1)}><ArrowDown /></Button>
                </>}
                <Switch checked={i >= 0} aria-label={tr("Show {label}", { label: tr(label) })} onChange={(e) => change({ sections: e.target.checked ? [...shop.sections, id] : shop.sections.filter((x) => x !== id) })} />
              </li>
            );
          })}
        </ul>
      </Card>
    </div>
  );
}

export function InfoTab({ shop, change, currency }: { shop: Storefront; change: Change; currency: string }) {
  const tr = useT();
  const [fixed, setFixed] = React.useState(!!shop.deliveryFee);
  return (
    <Card className="grid gap-4 p-5 sm:grid-cols-2">
      <div><Label htmlFor="shop-slug">{tr("Shop address (after /s/)")}</Label><Input id="shop-slug" maxLength={60} value={shop.slug} onChange={(e) => change({ slug: e.target.value.toLowerCase().replace(/\s+/g, "-") })} />{shop.status === "published" && <p className="mt-1 text-xs text-muted">{tr("Changing it breaks links you already shared.")}</p>}</div>
      <div><Label htmlFor="shop-language">{tr("Shop language")}</Label><Select id="shop-language" value={shop.language} onChange={(e) => change({ language: e.target.value as PageLanguage })}>{PAGE_LANGUAGES.map((l) => <option key={l.id} value={l.id}>{tr(l.label)}</option>)}</Select></div>
      <div className="sm:col-span-2"><Label htmlFor="shop-tagline">{tr("Tagline")}</Label><Input id="shop-tagline" maxLength={160} value={shop.tagline} onChange={(e) => change({ tagline: e.target.value })} placeholder={tr("One line about what you sell")} /></div>
      <div><Label htmlFor="shop-phone">{tr("Phone")}</Label><Input id="shop-phone" type="tel" maxLength={30} value={shop.phone} onChange={(e) => change({ phone: e.target.value })} /></div>
      <div><Label htmlFor="shop-whatsapp">{tr("WhatsApp, with country code")}</Label><Input id="shop-whatsapp" type="tel" maxLength={30} value={shop.whatsapp} onChange={(e) => change({ whatsapp: e.target.value })} placeholder="+221…" /></div>
      <p className="text-xs text-muted sm:col-span-2">{tr("Buyers see these numbers. One is needed to publish.")}</p>
      <div className="sm:col-span-2"><Label htmlFor="shop-delivery">{tr("Delivery")}</Label><Textarea id="shop-delivery" maxLength={1000} value={shop.deliveryNote} onChange={(e) => change({ deliveryNote: e.target.value })} placeholder={tr("Areas, delays and cost you can really offer")} /></div>
      <fieldset className="sm:col-span-2"><legend className="mb-1.5 text-sm font-medium">{tr("Delivery price")}</legend>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
          {([["ask", "Told on the phone"], ["free", "Free"], ["fixed", "Fixed price"]] as const).map(([k, text]) => <label key={k} className="flex min-h-11 items-center gap-2"><input type="radio" name="delivery-price" checked={(shop.deliveryFee === null ? "ask" : shop.deliveryFee === 0 && !fixed ? "free" : "fixed") === k} onChange={() => { setFixed(k === "fixed"); change({ deliveryFee: k === "ask" ? null : 0 }); }} className="size-4 accent-accent-ink" /> {tr(text)}</label>)}
          {(fixed || !!shop.deliveryFee) && <span className="flex items-center gap-2"><Label htmlFor="shop-fee" className="sr-only">{tr("Delivery price")}</Label><PriceInput id="shop-fee" value={shop.deliveryFee} onChange={(n) => change({ deliveryFee: n })} /> {currency}</span>}
        </div>
        <p className="mt-1 text-xs text-muted">{tr("Used by shops with a theme and by the new landing pages: a fixed price is added to the total.")}</p>
      </fieldset>
      <div className="sm:col-span-2"><Label htmlFor="shop-returns">{tr("Returns")}</Label><Textarea id="shop-returns" maxLength={1000} value={shop.returnsNote} onChange={(e) => change({ returnsNote: e.target.value })} placeholder={tr("What happens if a buyer refuses or returns a product")} /></div>
      <div className="sm:col-span-2"><Label htmlFor="shop-about">{tr("About the shop")}</Label><Textarea id="shop-about" maxLength={2000} value={shop.about} onChange={(e) => change({ about: e.target.value })} placeholder={tr("Optional")} /></div>
    </Card>
  );
}
