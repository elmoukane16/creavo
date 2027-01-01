"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowLeft, ArrowRight, Check, Loader2 } from "lucide-react";
import { useT } from "@/lib/i18n/use-t";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useUser } from "@/components/providers/user-provider";
import { productRepository } from "@/lib/products";
import { withCountry } from "@/lib/currency";
import type { Product, ProductInput } from "@/lib/products/types";
import { emptyDraft, STEPS, toPrice, validateStep, type FieldErrors, type ProductDraft } from "@/lib/products/validation";
import { cn } from "@/lib/utils";
import { ImagesStep, InformationStep, MarketStep, ReviewStep } from "./wizard-steps";

function draftFromProduct(p: Product): ProductDraft {
  return {
    images: p.images, name: p.name, description: p.description, category: p.category, price: String(p.price),
    sku: p.sku ?? "", compareAtPrice: p.compareAtPrice ? String(p.compareAtPrice) : "", currency: p.currency, features: p.features,
    benefits: p.benefits, targetCountry: p.targetCountry, targetLanguage: p.targetLanguage, targetAudience: p.targetAudience,
    marketingTone: p.marketingTone, status: p.status,
  };
}

function toInput(d: ProductDraft): ProductInput {
  return {
    images: d.images, name: d.name.trim(), description: d.description.trim(), category: d.category,
    sku: d.sku.trim(), price: toPrice(d.price), compareAtPrice: d.compareAtPrice.trim() ? toPrice(d.compareAtPrice) : null, currency: d.currency,
    features: d.features, benefits: d.benefits, targetCountry: d.targetCountry, targetLanguage: d.targetLanguage,
    targetAudience: d.targetAudience.trim(), marketingTone: d.marketingTone, status: d.status,
  };
}

export function ProductWizard({ product }: { product?: Product }) {
  const tr = useT();
  const router = useRouter();
  const user = useUser();
  const editing = Boolean(product);
  const [step, setStep] = React.useState(0);
  const [draft, setDraft] = React.useState<ProductDraft>(() => (product ? draftFromProduct(product) : emptyDraft));
  const [errors, setErrors] = React.useState<FieldErrors>({});
  const [saving, setSaving] = React.useState(false);
  const [saveError, setSaveError] = React.useState<string | null>(null);
  // The currency follows the country until it is picked by hand. A saved product always keeps its own.
  const keepCurrency = React.useRef(editing);
  const topRef = React.useRef<HTMLDivElement>(null);

  const set = React.useCallback(<K extends keyof ProductDraft>(key: K, value: ProductDraft[K]) => {
    if (key === "currency") keepCurrency.current = true;
    const keep = keepCurrency.current;
    setDraft((d) => (key === "targetCountry" ? withCountry(d, value as string, keep) : { ...d, [key]: value }));
    setErrors((e) => (e[key] ? { ...e, [key]: undefined, ...(key === "targetCountry" && { currency: undefined }) } : e));
  }, []);

  function goTo(n: number) {
    setStep(n);
    topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    const stepErrors = validateStep(step, draft);
    if (Object.keys(stepErrors).length) { setErrors(stepErrors); return; }
    if (step < STEPS.length - 1) { goTo(step + 1); return; }

    // Final safety net: re-validate everything before saving.
    for (let s = 0; s < 3; s++) {
      const err = validateStep(s, draft);
      if (Object.keys(err).length) { setErrors(err); goTo(s); return; }
    }
    setSaving(true);
    setSaveError(null);
    try {
      const saved = product
        ? await productRepository.update(product.id, toInput(draft))
        : await productRepository.create(toInput(draft), user.id);
      router.push(`/products/${saved.id}`);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "Could not save the product. Please try again.");
      setSaving(false);
    }
  }

  const errorKeys = Object.keys(errors).filter((k) => errors[k as keyof ProductDraft]) as (keyof ProductDraft)[];

  return (
    <form onSubmit={onSubmit} noValidate className="mx-auto max-w-3xl" aria-label={editing ? tr("Edit product") : tr("Add product")}>
      <div ref={topRef} className="scroll-mt-24" />
      <ol className="mb-6 grid grid-cols-4 gap-2" aria-label={tr("Progress")}>
        {STEPS.map((label, i) => {
          const done = i < step;
          return (
            <li key={label} aria-current={i === step ? "step" : undefined}>
              <button
                type="button" disabled={!editing && i > step} onClick={() => goTo(i)}
                className={cn("flex w-full flex-col gap-2 text-left", !editing && i > step && "cursor-not-allowed")}
              >
                <span className={cn("h-1 rounded-full transition-colors", i <= step ? "bg-accent" : "bg-line")} />
                <span className="flex items-center gap-2 text-xs font-medium sm:text-sm">
                  <span className={cn("grid size-5 shrink-0 place-items-center rounded-full text-[11px]", done ? "bg-ink text-paper" : i === step ? "bg-accent text-on-accent" : "bg-cream text-muted")}>
                    {done ? <Check className="size-3" /> : i + 1}
                  </span>
                  <span className={cn("truncate", i > step && "text-muted")}>{tr(label)}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>

      <Card>
        <CardContent className="p-5 sm:p-8">
          {errorKeys.length > 0 && step < 3 && (
            <p role="alert" className="mb-6 flex items-center gap-2 rounded-field bg-danger-soft px-3 py-2 text-sm text-danger">
              <AlertCircle className="size-4 shrink-0" /> {tr("Please correct what is marked above to continue.")}
            </p>
          )}
          {step === 0 && <ImagesStep draft={draft} errors={errors} set={set} />}
          {step === 1 && <InformationStep draft={draft} errors={errors} set={set} saved={product} />}
          {step === 2 && <MarketStep draft={draft} errors={errors} set={set} />}
          {step === 3 && <ReviewStep draft={draft} set={set} goTo={goTo} />}
          {saveError && <p role="alert" className="mt-6 rounded-field bg-danger-soft px-3 py-2 text-sm text-danger">{tr(saveError)}</p>}
        </CardContent>
      </Card>

      <div className="mt-6 flex items-center justify-between gap-3">
        <Button type="button" variant="outline" onClick={() => (step === 0 ? router.back() : goTo(step - 1))} disabled={saving}>
          <ArrowLeft /> {step === 0 ? tr("Cancel") : tr("Back")}
        </Button>
        <Button type="submit" variant={step === STEPS.length - 1 ? "accent" : "default"} disabled={saving}>
          {saving && <Loader2 className="animate-spin" />}
          {step === STEPS.length - 1 ? (editing ? tr("Save changes") : tr("Create product")) : tr("Continue")}
          {step < STEPS.length - 1 && <ArrowRight />}
        </Button>
      </div>
    </form>
  );
}
