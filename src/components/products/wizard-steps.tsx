"use client";

import * as React from "react";
import { Pencil } from "lucide-react";
import { useT } from "@/lib/i18n/use-t";
import { FormField } from "@/components/ui/form-field";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ImageUploader } from "./image-uploader";
import { TagListInput } from "./tag-list-input";
import { countryNames, currencyLabel, currencyNote, currencyOptions } from "@/lib/currency";
import { categories, languages, tones } from "@/lib/products/options";
import { toPrice, type FieldErrors, type ProductDraft } from "@/lib/products/validation";
import { formatCurrency } from "@/lib/utils";

interface StepProps {
  draft: ProductDraft;
  errors: FieldErrors;
  set: <K extends keyof ProductDraft>(key: K, value: ProductDraft[K]) => void;
}

const inv = (e?: string, id?: string) => ({ "aria-invalid": e ? true : undefined, "aria-describedby": e && id ? `${id}-error` : undefined }) as const;

export function ImagesStep({ draft, errors, set }: StepProps) {
  const tr = useT();
  return (
    <div>
      <h2 className="text-lg font-semibold tracking-tight">{tr("Product images")}</h2>
      <p className="mb-6 mt-1 text-sm text-muted">{tr("Clear photos on a plain background give the AI studios the best results. The first image is your main image.")}</p>
      <ImageUploader value={draft.images} onChange={(v) => set("images", v)} error={errors.images} />
    </div>
  );
}

export function InformationStep({ draft, errors, set, saved }: StepProps & { saved?: { currency: string } }) {
  const tr = useT();
  return (
    <div>
      <h2 className="text-lg font-semibold tracking-tight">{tr("Product information")}</h2>
      <p className="mb-6 mt-1 text-sm text-muted">{tr("This profile is reused by every STORAVID tool, so be specific.")}</p>
      <div className="grid gap-5 sm:grid-cols-2">
        <FormField id="name" label={tr("Product name")} required error={errors.name} className="sm:col-span-2">
          <Input id="name" value={draft.name} maxLength={120} placeholder={tr("e.g. Ceramic Pour-Over Set")} onChange={(e) => set("name", e.target.value)} {...inv(errors.name, "name")} />
        </FormField>
        <FormField id="description" label={tr("Description")} hint={`${draft.description.length}/2000`} error={errors.description} className="sm:col-span-2">
          <Textarea id="description" value={draft.description} rows={4} placeholder={tr("What it is, what it is made of, who it is for…")} onChange={(e) => set("description", e.target.value)} {...inv(errors.description, "description")} />
        </FormField>
        <FormField id="category" label={tr("Category")} required error={errors.category}>
          <Select id="category" value={draft.category} onChange={(e) => set("category", e.target.value)} {...inv(errors.category, "category")}>
            <option value="">{tr("Select a category")}</option>
            {categories.map((c) => <option key={c} value={c}>{tr(c)}</option>)}
          </Select>
        </FormField>
        <FormField id="sku" label="SKU" hint={tr("Optional")}>
          <Input id="sku" value={draft.sku} maxLength={60} onChange={(e) => set("sku", e.target.value)} />
        </FormField>
        <FormField id="targetCountry" label={tr("Target country")} required error={errors.targetCountry}>
          <Select id="targetCountry" value={draft.targetCountry} onChange={(e) => set("targetCountry", e.target.value)} {...inv(errors.targetCountry, "targetCountry")}>
            <option value="">{tr("Select a country")}</option>
            {countryNames.map((c) => <option key={c} value={c}>{tr(c)}</option>)}
          </Select>
        </FormField>
        <FormField id="currency" label={tr("Currency")} required error={errors.currency}>
          <Select
            id="currency" value={draft.currency} onChange={(e) => set("currency", e.target.value)}
            aria-invalid={errors.currency ? true : undefined} aria-describedby={errors.currency ? "currency-error currency-note" : "currency-note"}
          >
            {!draft.currency && <option value="" disabled>{tr("Select a currency")}</option>}
            {currencyOptions(saved?.currency ?? "").map((c) => <option key={c} value={c}>{tr(currencyLabel(c))}</option>)}
          </Select>
          <p id="currency-note" className="mt-1.5 text-xs text-muted">{tr(currencyNote({ country: draft.targetCountry, currency: draft.currency, saved }))}</p>
        </FormField>
        <FormField id="price" label={tr("Selling price")} required error={errors.price}>
          <Input id="price" inputMode="decimal" value={draft.price} placeholder="0.00" onChange={(e) => set("price", e.target.value)} {...inv(errors.price, "price")} />
        </FormField>
        <FormField id="compareAtPrice" label={tr("Compare-at price")} hint={tr("Optional")} error={errors.compareAtPrice}>
          <Input id="compareAtPrice" inputMode="decimal" value={draft.compareAtPrice} placeholder="0.00" onChange={(e) => set("compareAtPrice", e.target.value)} {...inv(errors.compareAtPrice, "compareAtPrice")} />
        </FormField>
        <FormField id="feature-input" label={tr("Features")} hint={tr("What the product has")} className="sm:col-span-2">
          <TagListInput id="feature-input" values={draft.features} onChange={(v) => set("features", v)} placeholder={tr("e.g. Dishwasher safe")} />
        </FormField>
        <FormField id="benefit-input" label={tr("Benefits")} hint={tr("What the customer gets")} className="sm:col-span-2">
          <TagListInput id="benefit-input" values={draft.benefits} onChange={(v) => set("benefits", v)} placeholder={tr("e.g. Better coffee at home")} />
        </FormField>
      </div>
    </div>
  );
}

export function MarketStep({ draft, errors, set }: StepProps) {
  const tr = useT();
  return (
    <div>
      <h2 className="text-lg font-semibold tracking-tight">{tr("Target market")}</h2>
      <p className="mb-6 mt-1 text-sm text-muted">{tr("Scripts, captions and pages will be written for this audience and language.")}</p>
      <div className="grid gap-5 sm:grid-cols-2">
        <FormField id="targetLanguage" label={tr("Content language")} required error={errors.targetLanguage}>
          <Select id="targetLanguage" value={draft.targetLanguage} onChange={(e) => set("targetLanguage", e.target.value)} {...inv(errors.targetLanguage, "targetLanguage")}>
            <option value="">{tr("Select a language")}</option>
            {languages.map((l) => <option key={l} value={l}>{tr(l)}</option>)}
          </Select>
        </FormField>
        <FormField id="targetAudience" label={tr("Target audience")} required error={errors.targetAudience} className="sm:col-span-2">
          <Textarea id="targetAudience" value={draft.targetAudience} rows={3} placeholder={tr("e.g. Women 25–40 who care about home decor and buy on mobile")} onChange={(e) => set("targetAudience", e.target.value)} {...inv(errors.targetAudience, "targetAudience")} />
        </FormField>
        <FormField id="marketingTone" label={tr("Marketing tone")} required error={errors.marketingTone} className="sm:col-span-2">
          <Select id="marketingTone" value={draft.marketingTone} onChange={(e) => set("marketingTone", e.target.value)} {...inv(errors.marketingTone, "marketingTone")}>
            {tones.map((t) => <option key={t} value={t}>{tr(t)}</option>)}
          </Select>
        </FormField>
      </div>
    </div>
  );
}

function ReviewBlock({ title, onEdit, children }: { title: string; onEdit: () => void; children: React.ReactNode }) {
  const tr = useT();
  return (
    <section className="rounded-card border border-line p-5">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-sm font-semibold">{tr(title)}</h3>
        <Button type="button" variant="ghost" size="sm" onClick={onEdit}><Pencil /> {tr("Edit")}</Button>
      </div>
      {children}
    </section>
  );
}

function Row({ k, v }: { k: string; v: React.ReactNode }) {
  const tr = useT();
  return (
    <div className="grid gap-1 py-2 sm:grid-cols-[160px_1fr] sm:gap-4">
      <dt className="text-sm text-muted">{tr(k)}</dt>
      <dd className="min-w-0 break-words text-sm">{v || <span className="text-muted">—</span>}</dd>
    </div>
  );
}

function Chips({ items }: { items: string[] }) {
  if (!items.length) return null;
  return <ul className="flex flex-wrap gap-1.5">{items.map((i) => <li key={i} className="rounded-full bg-cream px-2.5 py-0.5 text-xs">{i}</li>)}</ul>;
}

export function ReviewStep({ draft, set, goTo }: Pick<StepProps, "draft" | "set"> & { goTo: (step: number) => void }) {
  const tr = useT();
  const price = toPrice(draft.price);
  const compare = toPrice(draft.compareAtPrice);
  return (
    <div>
      <h2 className="text-lg font-semibold tracking-tight">{tr("Review")}</h2>
      <p className="mb-6 mt-1 text-sm text-muted">{tr("Check everything before saving. You can edit the product at any time.")}</p>
      <div className="space-y-4">
        <ReviewBlock title={tr("Images")} onEdit={() => goTo(0)}>
          <ul className="grid grid-cols-4 gap-2 sm:grid-cols-6">
            {draft.images.map((img, i) => (
              <li key={img.id} className="relative overflow-hidden rounded-field border border-line">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={img.url} alt={img.name} className="aspect-square w-full object-cover" />
                {i === 0 && <span className="absolute left-1 top-1 rounded-full bg-ink px-1.5 py-0.5 text-[9px] text-paper">{tr("Main")}</span>}
              </li>
            ))}
          </ul>
        </ReviewBlock>
        <ReviewBlock title={tr("Product information")} onEdit={() => goTo(1)}>
          <dl className="divide-y divide-line">
            <Row k="Name" v={draft.name} />
            <Row k="Description" v={draft.description} />
            <Row k="Category" v={tr(draft.category)} />
            <Row k="Country" v={tr(draft.targetCountry)} />
            <Row k="Currency" v={tr(currencyLabel(draft.currency))} />
            <Row k="Selling price" v={Number.isNaN(price) ? "" : formatCurrency(price, draft.currency)} />
            <Row k="Compare-at price" v={Number.isNaN(compare) ? "" : formatCurrency(compare, draft.currency)} />
            <Row k="Features" v={<Chips items={draft.features} />} />
            <Row k="Benefits" v={<Chips items={draft.benefits} />} />
          </dl>
        </ReviewBlock>
        <ReviewBlock title={tr("Target market")} onEdit={() => goTo(2)}>
          <dl className="divide-y divide-line">
            <Row k="Language" v={tr(draft.targetLanguage)} />
            <Row k="Audience" v={draft.targetAudience} />
            <Row k="Tone" v={tr(draft.marketingTone)} />
          </dl>
        </ReviewBlock>
        <FormField id="status" label={tr("Status")} hint={tr("Only Active products are used as live")}>
          <Select id="status" value={draft.status} onChange={(e) => set("status", e.target.value as ProductDraft["status"])} className="sm:max-w-xs">
            <option value="active">{tr("Active")}</option>
            <option value="draft">{tr("Draft")}</option>
            <option value="archived">{tr("Archived")}</option>
          </Select>
        </FormField>
      </div>
    </div>
  );
}