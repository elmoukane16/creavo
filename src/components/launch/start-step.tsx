"use client";

import * as React from "react";
import { Loader2, PencilLine, Sparkles } from "lucide-react";
import { useT } from "@/lib/i18n/use-t";
import { ImageUploader } from "@/components/products/image-uploader";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { FormField } from "@/components/ui/form-field";
import { Input, Select, Textarea } from "@/components/ui/input";
import { countryNames, currencyLabel, currencyNote, currencyOptions } from "@/lib/currency";
import { CONSENT_LABEL, CONSENT_POINTS, GOOGLE_TERMS_URL } from "@/lib/launch/consent";
import type { LaunchDraft, LaunchErrors } from "@/lib/launch/draft";
import { MAX_NOTES } from "@/lib/launch/request";
import { languages } from "@/lib/products/options";

export type SetDraft = <K extends keyof LaunchDraft>(key: K, value: LaunchDraft[K]) => void;
export const invalid = (id: string, error?: string) => ({ "aria-invalid": error ? true : undefined, "aria-describedby": error ? `${id}-error` : undefined }) as const;

export function StartStep({ draft, errors, set, available, analyzing, aiError, onAnalyze, onManual }: {
  draft: LaunchDraft; errors: LaunchErrors; set: SetDraft;
  /** null while checking. */
  available: boolean | null;
  analyzing: boolean; aiError: string;
  onAnalyze: (notes: string) => void; onManual: () => void;
}) {
  const tr = useT();
  // Never stored: consent is given for each launch.
  const [consent, setConsent] = React.useState(false);
  const [notes, setNotes] = React.useState("");

  return (
    <fieldset disabled={analyzing} className="min-w-0 space-y-6">
      <Card>
        <CardContent className="p-5 sm:p-8">
          <h2 className="mb-5 text-lg font-semibold tracking-tight">{tr("Photos and price")}</h2>
          <ImageUploader value={draft.images} onChange={(v) => set("images", v)} error={errors.images} />
          <div className="mt-6 grid gap-5 sm:grid-cols-2">
            <FormField id="targetCountry" label={tr("Target country")} required error={errors.targetCountry}>
              <Select id="targetCountry" value={draft.targetCountry} onChange={(e) => set("targetCountry", e.target.value)} {...invalid("targetCountry", errors.targetCountry)}>
                <option value="">{tr("Select a country")}</option>
                {countryNames.map((c) => <option key={c} value={c}>{tr(c)}</option>)}
              </Select>
            </FormField>
            <FormField id="targetLanguage" label={tr("Content language")} required error={errors.targetLanguage}>
              <Select id="targetLanguage" value={draft.targetLanguage} onChange={(e) => set("targetLanguage", e.target.value)} {...invalid("targetLanguage", errors.targetLanguage)}>
                <option value="">{tr("Select a language")}</option>
                {languages.map((l) => <option key={l} value={l}>{tr(l)}</option>)}
              </Select>
            </FormField>
            <FormField id="price" label={tr("Selling price")} required error={errors.price}>
              <Input id="price" inputMode="decimal" value={draft.price} placeholder="0.00" onChange={(e) => set("price", e.target.value)} {...invalid("price", errors.price)} />
            </FormField>
            <FormField id="currency" label={tr("Currency")} required error={errors.currency}>
              <Select id="currency" value={draft.currency} onChange={(e) => set("currency", e.target.value)} {...invalid("currency", errors.currency)}>
                {!draft.currency && <option value="" disabled>{tr("Select a currency")}</option>}
                {currencyOptions().map((c) => <option key={c} value={c}>{tr(currencyLabel(c))}</option>)}
              </Select>
              <p className="mt-1.5 text-xs text-muted">{tr(currencyNote({ country: draft.targetCountry, currency: draft.currency }))}</p>
            </FormField>
            <FormField id="productLink" label={tr("Product link")} hint={tr("Optional")} error={errors.productLink}>
              <Input id="productLink" type="url" value={draft.productLink} maxLength={500} placeholder="https://" onChange={(e) => set("productLink", e.target.value)} {...invalid("productLink", errors.productLink)} />
            </FormField>
            <FormField id="videoLink" label={tr("Video link")} hint={tr("Optional")} error={errors.videoLink}>
              <Input id="videoLink" type="url" value={draft.videoLink} maxLength={500} placeholder="https://" onChange={(e) => set("videoLink", e.target.value)} {...invalid("videoLink", errors.videoLink)} />
            </FormField>
          </div>
          <p className="mt-3 text-xs text-muted">{tr("Links are saved with the product for your reference. STORAVID does not read them.")}</p>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-5 sm:p-8">
          <h2 className="text-lg font-semibold tracking-tight">{tr("Product details")}</h2>
          {available === null ? <p role="status" className="mt-3 text-sm text-muted">{tr("Checking whether AI analysis is available…")}</p>
            : available ? (
              <div className="mt-2 space-y-5">
                <p className="text-sm text-muted">{tr("Google Gemini can suggest the name, description, benefits and marketing angles from your photos. You check every suggestion before anything is saved.")}</p>
                <FormField id="notes" label={tr("Facts about the product")} hint={tr("Optional · {n}/{MAX_NOTES}", { n: notes.length, MAX_NOTES })}>
                  <Textarea id="notes" rows={3} maxLength={MAX_NOTES} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder={tr("e.g. Stainless steel, 500 ml, comes with a lid")} />
                </FormField>
                <div className="rounded-card border border-line bg-cream/40 p-4">
                  <h3 className="text-sm font-semibold">{tr("Before you send anything to Google")}</h3>
                  <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm">{CONSENT_POINTS.map((p) => <li key={p}>{tr(p)}</li>)}</ul>
                  <p className="mt-2 text-sm"><a href={GOOGLE_TERMS_URL} target="_blank" rel="noreferrer" className="font-medium underline underline-offset-2">{tr("Read Google's terms")}</a></p>
                  <label className="mt-4 flex items-start gap-3 text-sm font-medium">
                    <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 size-5 shrink-0 accent-accent-ink" />
                    {tr(CONSENT_LABEL)}
                  </label>
                </div>
                {aiError && <p role="alert" className="rounded-field bg-danger-soft px-3 py-2 text-sm text-danger">{tr(aiError)}</p>}
                <div className="flex flex-col gap-3 sm:flex-row">
                  <Button type="button" disabled={!consent || analyzing} onClick={() => onAnalyze(notes)}>
                    {analyzing ? <Loader2 className="animate-spin" /> : <Sparkles />} {analyzing ? tr("Analysing your photos…") : tr("Analyse with AI")}
                  </Button>
                  <Button type="button" variant="outline" onClick={onManual}><PencilLine /> {tr("Fill in by hand")}</Button>
                </div>
                {analyzing && <p role="status" className="text-sm text-muted">{tr("This can take up to 40 seconds.")}</p>}
              </div>
            ) : (
              <div className="mt-2 space-y-5">
                <p className="text-sm text-muted">{tr("AI analysis is not connected, so you fill in the details yourself. Saving the product and creating the landing page work the same way.")}</p>
                <Button type="button" onClick={onManual}><PencilLine /> {tr("Fill in by hand")}</Button>
              </div>
            )}
        </CardContent>
      </Card>
    </fieldset>
  );
}
