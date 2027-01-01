"use client";

import * as React from "react";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, LayoutTemplate, Loader2, Package, RefreshCw, Store as StoreIcon } from "lucide-react";
import { useT } from "@/lib/i18n/use-t";
import { useUser } from "@/components/providers/user-provider";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { assetRepository } from "@/lib/assets";
import { listStores } from "@/lib/commerce/repository";
import { useList } from "@/lib/commerce/use-list";
import { withCountry } from "@/lib/currency";
import { analysisAvailable, analyze } from "@/lib/launch/client";
import {
  applyProfile, cleanFaq, emptyLaunch, REVIEW_FIELDS, toAssets, toProductInput, validateReview, validateStart,
  type LaunchDraft, type LaunchErrors, type ReviewField,
} from "@/lib/launch/draft";
import { findDuplicates, type Duplicate } from "@/lib/launch/duplicates";
import { newProgress, saveLaunch, type LaunchPlan } from "@/lib/launch/save";
import { productRepository } from "@/lib/products";
import { addToShop } from "@/lib/shop/media";
import { listStorefronts } from "@/lib/shop/repository";
import { savePage } from "@/lib/storefront/repository";
import { ReviewStep } from "./review-step";
import { StartStep, type SetDraft } from "./start-step";

type Step = "start" | "review" | "done";
const isReviewField = (key: string): key is ReviewField => (REVIEW_FIELDS as readonly string[]).includes(key);
const message = (e: unknown, fallback: string) => (e instanceof Error ? e.message : fallback);

export function LaunchFlow() {
  const [attempt, setAttempt] = React.useState(0);
  return <Launch key={attempt} onRestart={() => setAttempt((n) => n + 1)} />;
}

function Launch({ onRestart }: { onRestart: () => void }) {
  const tr = useT();
  const user = useUser();
  const { items: stores } = useList(listStores);
  const { items: shops } = useList(listStorefronts);
  const [inShop, setInShop] = React.useState(false);
  const [step, setStep] = React.useState<Step>("start");
  const [draft, setDraft] = React.useState<LaunchDraft>(emptyLaunch);
  const [errors, setErrors] = React.useState<LaunchErrors>({});
  const [available, setAvailable] = React.useState<boolean | null>(null);
  const [analyzing, setAnalyzing] = React.useState(false);
  const [aiError, setAiError] = React.useState("");
  // Suggestions still to confirm, and every field whose first text came from AI.
  const [pending, setPending] = React.useState<ReadonlySet<ReviewField>>(new Set());
  const [fromAi, setFromAi] = React.useState<ReadonlySet<ReviewField>>(new Set());
  const [duplicates, setDuplicates] = React.useState<Duplicate[]>([]);
  // undefined until the merchant has answered; null means "create a new product".
  const [updateId, setUpdateId] = React.useState<string | null | undefined>(undefined);
  const [store, setStore] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [saveError, setSaveError] = React.useState("");
  const [problems, setProblems] = React.useState<string[]>([]);

  const [progress] = React.useState(() => newProgress());
  const plan = React.useRef<LaunchPlan | null>(null);
  const busy = React.useRef(false);
  const currencyChosen = React.useRef(false);
  const top = React.useRef<HTMLDivElement>(null);
  const storeId = store ?? (stores?.length === 1 ? stores[0].id : "");

  const front = shops?.find((s) => s.storeId === storeId);
  const shop = front ? { published: front.status === "published", currency: stores?.find((s) => s.id === storeId)?.currency ?? "" } : null;

  React.useEffect(() => {
    analysisAvailable().then(setAvailable, () => setAvailable(false));
  }, []);

  const unsaved = step !== "done" && draft.images.length > 0;
  React.useEffect(() => {
    if (!unsaved) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [unsaved]);

  function confirm(field: ReviewField) {
    setPending((p) => new Set([...p].filter((f) => f !== field)));
  }

  const set: SetDraft = (key, value) => {
    if (key === "currency") currencyChosen.current = true;
    const keep = currencyChosen.current;
    setDraft((d) => (key === "targetCountry" ? withCountry(d, value as string, keep) : { ...d, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined, ...(key === "targetCountry" && { currency: undefined }) }));
    if (isReviewField(key)) confirm(key);
    // A new name, SKU or photo can match other products, so the question is asked again.
    if (key === "name" || key === "sku" || key === "images") { setDuplicates([]); setUpdateId(undefined); }
  };

  function show(next: Step) {
    setStep(next);
    requestAnimationFrame(() => { top.current?.focus({ preventScroll: true }); top.current?.scrollIntoView({ behavior: "smooth", block: "start" }); });
  }

  /** Marks the fields to fix and moves to the first one. */
  function report(found: LaunchErrors) {
    setErrors(found);
    const ids = Object.keys(found);
    if (ids.length) requestAnimationFrame(() => (document.getElementById(ids.find((id) => id !== "images") ?? "") ?? top.current)?.focus());
    return ids.length > 0;
  }

  async function runAnalysis(notes: string) {
    if (busy.current || report(validateStart(draft))) return;
    busy.current = true;
    setAnalyzing(true);
    setAiError("");
    try {
      const profile = await analyze({ images: draft.images, country: draft.targetCountry, language: draft.targetLanguage, notes });
      const next = applyProfile(draft, pending, profile);
      setDraft(next.draft);
      setPending(next.pending);
      setFromAi((f) => new Set([...f, ...next.pending]));
      setDuplicates([]);
      setUpdateId(undefined);
      show("review");
    } catch (e) {
      setAiError(message(e, "The analysis did not finish. Try again, or fill in the details by hand."));
    } finally {
      busy.current = false;
      setAnalyzing(false);
    }
  }

  async function run(current: LaunchPlan) {
    setProblems(await saveLaunch(current, progress, { products: productRepository, assets: assetRepository, savePage, ownerId: user.id, addToShop }));
  }

  async function save() {
    if (busy.current) return;
    setSaveError("");
    if (report(validateReview(draft))) return;
    if (pending.size) { setSaveError("Check the AI suggestions first. Confirm or edit each one, or choose “I checked them all”."); return; }
    busy.current = true;
    setSaving(true);
    try {
      // The library is read now, so a product added since this page opened is found too.
      const library = await productRepository.list();
      const matches = findDuplicates(draft, library.filter((p) => p.id !== progress.productId));
      setDuplicates(matches);
      const answered = updateId === null || matches.some((d) => d.product.id === updateId);
      if (matches.length && !answered) {
        setUpdateId(undefined);
        setSaveError("This looks like a product you already have. Choose what to do above.");
        return;
      }
      plan.current = {
        input: toProductInput(draft), updateId: updateId ?? null, storeId: storeId || null,
        page: { headline: draft.headline.trim(), faq: cleanFaq(draft.faq) }, assets: toAssets(draft, fromAi),
        shopStoreId: shop && inShop ? storeId : null,
      };
      await run(plan.current);
      show("done");
    } catch (e) {
      setSaveError(message(e, "Could not save the product. Nothing is lost: try again."));
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }

  async function retry() {
    if (busy.current || !plan.current) return;
    busy.current = true;
    setSaving(true);
    try {
      await run(plan.current);
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }

  const { product, page } = progress;
  return (
    <div ref={top} tabIndex={-1} className="mx-auto max-w-3xl scroll-mt-24 outline-none">
      {/* Kept mounted so the notes and photos in progress survive a look back. */}
      <div hidden={step !== "start"}>
        <StartStep
          draft={draft} errors={errors} set={set} available={available} analyzing={analyzing} aiError={aiError}
          onAnalyze={(notes) => void runAnalysis(notes)} onManual={() => { if (!report(validateStart(draft))) show("review"); }}
        />
      </div>
      {step === "review" && (
        <ReviewStep
          draft={draft} errors={errors} set={set} pending={pending} onConfirm={confirm} onConfirmAll={() => setPending(new Set())}
          duplicates={duplicates} updateId={updateId} onUpdateId={setUpdateId} stores={stores ?? []} storeId={storeId} onStoreId={setStore} shop={shop} inShop={inShop} onInShop={setInShop}
          saving={saving} saveError={saveError} onBack={() => show("start")} onSave={() => void save()}
        />
      )}
      {step === "done" && product && (
        <Card>
          <CardContent className="p-5 sm:p-8">
            <h2 className="flex items-center gap-2 text-lg font-semibold tracking-tight">
              {problems.length ? <AlertTriangle className="size-5 text-accent-ink" /> : <CheckCircle2 className="size-5 text-success" />}
              {problems.length ? tr("Product saved, but something is missing") : tr("Product saved")}
            </h2>
            <p className="mt-2 text-sm">{tr("“{name}” is in your product library.", { name: product.name })} {page && tr("It has a draft landing page. Buyers cannot see the page until you publish it.")} {progress.inShop && tr("It was also added to your online shop.")}</p>
            {problems.length > 0 && (
              <div role="alert" className="mt-4 rounded-field bg-danger-soft p-4 text-sm text-danger">
                <p>{tr("These parts were not saved. Trying again will not create anything twice.")}</p>
                <ul className="mt-2 list-disc pl-5">{problems.map((p) => <li key={p}>{tr(p)}</li>)}</ul>
                <Button type="button" variant="outline" className="mt-3" disabled={saving} onClick={() => void retry()}>{saving ? <Loader2 className="animate-spin" /> : <RefreshCw />} {tr("Try again")}</Button>
              </div>
            )}
            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              {page && <Button asChild><Link href={`/landing-pages/${page.id}`}><LayoutTemplate /> {tr("Review landing page")}</Link></Button>}
              {progress.inShop && plan.current?.shopStoreId && <Button asChild variant="outline"><Link href={`/stores/${plan.current.shopStoreId}/shop`}><StoreIcon /> {tr("Open shop")}</Link></Button>}
              <Button asChild variant="outline"><Link href={`/products/${product.id}`}><Package /> {tr("Open product")}</Link></Button>
              <Button type="button" variant="ghost" onClick={onRestart} disabled={saving}>{tr("Launch another")}</Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
