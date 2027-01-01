"use client";

import * as React from "react";
import { ArrowLeft, Check, Loader2, Plus, Sparkles, X } from "lucide-react";
import { useT } from "@/lib/i18n/use-t";
import { TagListInput } from "@/components/products/tag-list-input";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { FormField } from "@/components/ui/form-field";
import { Input, Select, Textarea } from "@/components/ui/input";
import type { Store } from "@/lib/commerce/types";
import type { LaunchDraft, LaunchErrors, ReviewField } from "@/lib/launch/draft";
import type { Duplicate } from "@/lib/launch/duplicates";
import { categories, tones } from "@/lib/products/options";
import { toPrice } from "@/lib/products/validation";
import { formatCurrency } from "@/lib/utils";
import { invalid, type SetDraft } from "./start-step";

/** A field with a clear mark while its value is only an AI suggestion. */
function Suggested({ field, pending, onConfirm, label, children, className }: {
  field: ReviewField; pending: ReadonlySet<ReviewField>; onConfirm: (f: ReviewField) => void; label: string; children: React.ReactNode; className?: string;
}) {
  const tr = useT();
  return (
    <div className={className}>
      {children}
      {pending.has(field) && (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-accent-soft px-2.5 py-0.5 text-xs font-medium text-accent-ink"><Sparkles className="size-3" /> {tr("AI suggestion")}</span>
          <Button type="button" size="sm" variant="outline" aria-label={tr("Confirm {label}", { label: tr(label) })} onClick={() => onConfirm(field)}><Check /> {tr("Confirm")}</Button>
        </div>
      )}
    </div>
  );
}

function Questions({ draft, set }: { draft: LaunchDraft; set: SetDraft }) {
  const tr = useT();
  const [answers, setAnswers] = React.useState<Record<string, string>>({});
  if (!draft.questions.length) return null;
  const drop = (q: string) => set("questions", draft.questions.filter((x) => x !== q));
  return (
    <Card>
      <CardContent className="p-5 sm:p-8">
        <h2 className="text-lg font-semibold tracking-tight">{tr("Facts only you know")}</h2>
        <p className="mb-4 mt-1 text-sm text-muted">{tr("AI cannot verify these from photos. Write what is true, the way buyers should read it, and it is added to the features. Anything left here is saved as a private reminder.")}</p>
        <ul className="space-y-4">
          {draft.questions.map((q) => {
            const answer = answers[q]?.trim() ?? "";
            return (
              <li key={q}>
                <p className="mb-1.5 text-sm">{q}</p>
                <div className="flex gap-2">
                  <Input aria-label={tr("Answer: {q}", { q })} maxLength={140} value={answers[q] ?? ""} onChange={(e) => setAnswers((a) => ({ ...a, [q]: e.target.value }))} />
                  <Button type="button" variant="outline" disabled={!answer || draft.features.length >= 12} onClick={() => { set("features", [...draft.features.filter((f) => f !== answer), answer]); drop(q); }}><Plus /> {tr("Add")}</Button>
                  <Button type="button" variant="ghost" aria-label={tr("Remove question: {q}", { q })} onClick={() => drop(q)}><X /></Button>
                </div>
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
}

export function ReviewStep({ draft, errors, set, pending, onConfirm, onConfirmAll, duplicates, updateId, onUpdateId, stores, storeId, onStoreId, shop, inShop, onInShop, saving, saveError, onBack, onSave }: {
  draft: LaunchDraft; errors: LaunchErrors; set: SetDraft;
  pending: ReadonlySet<ReviewField>; onConfirm: (f: ReviewField) => void; onConfirmAll: () => void;
  duplicates: Duplicate[]; updateId: string | null | undefined; onUpdateId: (id: string | null) => void;
  stores: Store[]; storeId: string; onStoreId: (id: string) => void;
  /** The chosen store's online shop, if it has one. */
  shop: { published: boolean; currency: string } | null; inShop: boolean; onInShop: (v: boolean) => void;
  saving: boolean; saveError: string; onBack: () => void; onSave: () => void;
}) {
  const tr = useT();
  const mark = { pending, onConfirm };
  const lines = (key: "angles" | "sellingPoints" | "problems", label: string) => (
    <Suggested field={key} label={label} {...mark} className="sm:col-span-2">
      <FormField id={key} label={label} hint={tr("One per line")}>
        <Textarea id={key} rows={4} maxLength={2000} value={draft[key].join("\n")} onChange={(e) => set(key, e.target.value.split("\n"))} />
      </FormField>
    </Suggested>
  );
  const setFaq = (i: number, patch: Partial<{ q: string; a: string }>) => set("faq", draft.faq.map((f, n) => (n === i ? { ...f, ...patch } : f)));

  return (
    <fieldset disabled={saving} className="min-w-0 space-y-6">
      {pending.size > 0 && (
        <p role="status" className="rounded-field bg-accent-soft px-4 py-3 text-sm text-accent-ink">
          {pending.size === 1 ? tr("1 AI suggestion needs your check. Confirm what is true, or edit it: editing also counts as confirming.") : tr("{n} AI suggestions need your check. Confirm what is true, or edit it: editing also counts as confirming.", { n: pending.size })}
        </p>
      )}

      <Card>
        <CardContent className="p-5 sm:p-8">
          <h2 className="mb-5 text-lg font-semibold tracking-tight">{tr("Product")}</h2>
          <div className="grid gap-5 sm:grid-cols-2">
            <Suggested field="name" label={tr("product name")} {...mark} className="sm:col-span-2">
              <FormField id="name" label={tr("Product name")} required error={errors.name}>
                <Input id="name" value={draft.name} maxLength={120} onChange={(e) => set("name", e.target.value)} {...invalid("name", errors.name)} />
              </FormField>
            </Suggested>
            <Suggested field="description" label="description" {...mark} className="sm:col-span-2">
              <FormField id="description" label={tr("Description")} hint={`${draft.description.length}/2000`} error={errors.description}>
                <Textarea id="description" rows={5} value={draft.description} onChange={(e) => set("description", e.target.value)} {...invalid("description", errors.description)} />
              </FormField>
            </Suggested>
            <Suggested field="category" label="category" {...mark}>
              <FormField id="category" label={tr("Category")} required error={errors.category}>
                <Select id="category" value={draft.category} onChange={(e) => set("category", e.target.value)} {...invalid("category", errors.category)}>
                  <option value="">{tr("Select a category")}</option>
                  {categories.map((c) => <option key={c} value={c}>{tr(c)}</option>)}
                </Select>
              </FormField>
            </Suggested>
            <FormField id="sku" label="SKU" hint={tr("Optional")}>
              <Input id="sku" value={draft.sku} maxLength={60} onChange={(e) => set("sku", e.target.value)} />
            </FormField>
            <Suggested field="features" label="features" {...mark} className="sm:col-span-2">
              <FormField id="features" label={tr("Features")} hint={tr("What the product has")}>
                <TagListInput id="features" values={draft.features} onChange={(v) => set("features", v)} placeholder={tr("e.g. Folds flat")} />
              </FormField>
            </Suggested>
            <Suggested field="benefits" label="benefits" {...mark} className="sm:col-span-2">
              <FormField id="benefits" label={tr("Benefits")} hint={tr("What the customer gets")}>
                <TagListInput id="benefits" values={draft.benefits} onChange={(v) => set("benefits", v)} placeholder={tr("e.g. Saves counter space")} />
              </FormField>
            </Suggested>
          </div>
        </CardContent>
      </Card>

      <Questions draft={draft} set={set} />

      <Card>
        <CardContent className="p-5 sm:p-8">
          <h2 className="mb-5 text-lg font-semibold tracking-tight">{tr("Marketing")}</h2>
          <div className="grid gap-5 sm:grid-cols-2">
            <Suggested field="targetAudience" label={tr("target audience")} {...mark} className="sm:col-span-2">
              <FormField id="targetAudience" label={tr("Target audience")} required error={errors.targetAudience}>
                <Textarea id="targetAudience" rows={2} value={draft.targetAudience} onChange={(e) => set("targetAudience", e.target.value)} {...invalid("targetAudience", errors.targetAudience)} />
              </FormField>
            </Suggested>
            <FormField id="marketingTone" label={tr("Marketing tone")} required>
              <Select id="marketingTone" value={draft.marketingTone} onChange={(e) => set("marketingTone", e.target.value)}>{tones.map((t) => <option key={t} value={t}>{tr(t)}</option>)}</Select>
            </FormField>
            {lines("angles", "Marketing angles")}
            {lines("sellingPoints", "Selling points")}
            {lines("problems", "Problems it solves")}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-5 sm:p-8">
          <h2 className="text-lg font-semibold tracking-tight">{tr("Draft landing page")}</h2>
          <p className="mb-5 mt-1 text-sm text-muted">{tr("Built from the details above, at {x}. It stays a draft until you publish it in the Landing Page Builder.", { x: formatCurrency(toPrice(draft.price), draft.currency) })}</p>
          <div className="space-y-5">
            <Suggested field="headline" label="headline" {...mark}>
              <FormField id="headline" label={tr("Headline")} hint={tr("Optional")}>
                <Input id="headline" value={draft.headline} maxLength={200} onChange={(e) => set("headline", e.target.value)} />
              </FormField>
            </Suggested>
            <Suggested field="faq" label={tr("questions and answers")} {...mark}>
              <h3 className="mb-2 text-sm font-medium">{tr("Questions and answers")}</h3>
              <ul className="space-y-3">
                {draft.faq.map((f, i) => (
                  <li key={i} className="space-y-2 rounded-field border border-line p-3">
                    <Input aria-label={tr("Question {x}", { x: i + 1 })} placeholder={tr("Question")} maxLength={200} value={f.q} onChange={(e) => setFaq(i, { q: e.target.value })} />
                    <Textarea aria-label={tr("Answer {x}", { x: i + 1 })} placeholder={tr("Answer")} rows={2} maxLength={500} value={f.a} onChange={(e) => setFaq(i, { a: e.target.value })} />
                    <Button type="button" size="sm" variant="ghost" aria-label={tr("Remove question {x}", { x: i + 1 })} onClick={() => set("faq", draft.faq.filter((_, n) => n !== i))}><X /> {tr("Remove")}</Button>
                  </li>
                ))}
              </ul>
              {draft.faq.length < 6 && <Button type="button" size="sm" variant="outline" className="mt-3" onClick={() => set("faq", [...draft.faq, { q: "", a: "" }])}><Plus /> {tr("Add question")}</Button>}
            </Suggested>
            {stores.length > 0 && (
              <FormField id="store" label={tr("Store")} hint={tr("Needed before publishing")}>
                <Select id="store" value={storeId} onChange={(e) => onStoreId(e.target.value)}>
                  <option value="">{tr("Choose later")}</option>
                  {stores.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </Select>
              </FormField>
            )}
            {shop && (
              <div className="rounded-field border border-line p-4">
                <label className="flex items-start gap-3 text-sm font-medium"><input type="checkbox" checked={inShop} onChange={(e) => onInShop(e.target.checked)} className="mt-0.5 size-5 shrink-0 accent-accent-ink" /> {tr("Also add it to this store's online shop")}</label>
                {inShop && <p className="mt-2 pl-8 text-sm text-muted">{shop.currency !== draft.currency ? tr("Buyers will not see it: it is priced in {currency}, and this store sells in {currency2}.", { currency: draft.currency, currency2: shop.currency }) : shop.published ? tr("The shop is open, so buyers can order it as soon as you approve.") : tr("The shop is still a draft, so buyers do not see it yet.")}</p>}
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {duplicates.length > 0 && (
        <Card className="border-accent">
          <CardContent className="p-5 sm:p-8">
            <fieldset className="min-w-0">
              <legend className="text-lg font-semibold tracking-tight">{tr("You may already have this product")}</legend>
              <p className="mb-4 mt-1 text-sm text-muted">{tr("Updating replaces its details and price with the ones above. Its photos, orders and existing pages stay as they are.")}</p>
              <div className="space-y-2">
                {duplicates.map(({ product, reason }) => (
                  <label key={product.id} className="flex min-h-11 items-center gap-3 rounded-field border border-line px-3 py-2 text-sm">
                    <input type="radio" name="duplicate" checked={updateId === product.id} onChange={() => onUpdateId(product.id)} className="size-4 shrink-0 accent-accent-ink" />
                    <span className="min-w-0"><span className="font-medium">{tr("Update “{name}”", { name: product.name })}</span> <span className="text-muted">· {reason} · {formatCurrency(product.price, product.currency)}</span></span>
                  </label>
                ))}
                <label className="flex min-h-11 items-center gap-3 rounded-field border border-line px-3 py-2 text-sm">
                  <input type="radio" name="duplicate" checked={updateId === null} onChange={() => onUpdateId(null)} className="size-4 shrink-0 accent-accent-ink" />
                  <span className="font-medium">{tr("This is a different product. Create a new one.")}</span>
                </label>
              </div>
            </fieldset>
          </CardContent>
        </Card>
      )}

      {saveError && <p role="alert" className="rounded-field bg-danger-soft px-4 py-3 text-sm text-danger">{tr(saveError)}</p>}
      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
        <Button type="button" variant="outline" onClick={onBack}><ArrowLeft /> {tr("Back")}</Button>
        <div className="flex flex-col gap-3 sm:flex-row">
          {pending.size > 0 && <Button type="button" variant="outline" onClick={onConfirmAll}><Check /> {tr("I checked them all")}</Button>}
          <Button type="button" onClick={onSave}>{saving && <Loader2 className="animate-spin" />} {saving ? tr("Saving…") : tr("Approve and save")}</Button>
        </div>
      </div>
    </fieldset>
  );
}
