"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft, Check, Loader2 } from "lucide-react";
import { useT } from "@/lib/i18n/use-t";
import { useLanguage } from "@/lib/language";
import { pageAsSeen, useShopProduct } from "@/components/landing-editor/use-shop-product";
import { Landing } from "@/components/themes/landing/landing";
import { LandingFrame } from "@/components/themes/landing/landing-frame";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { answersOf, clarity, landingProblems, withAnswers } from "@/lib/landing/blocks";
import { generateLanding, STEPS, type Step } from "@/lib/landing/generate";
import { EXAMPLES, kindOf, promises, wordsOf } from "@/lib/landing/words";
import { listPages, savePage } from "@/lib/storefront/repository";
import type { LandingPage } from "@/lib/storefront/types";
import { cn } from "@/lib/utils";

const DONE: Record<Step, string> = { photos: "Photos placed", color: "Colour found: {x}", price: "Price and offers added", texts: "Texts written with your description", form: "Form connected" };
const ASK = ["What annoys your customers, before having this product?", "What does this product change for them?", "What is in the parcel?"];

/** Photo, colour, price, texts, form: a whole draft from one tap, three questions at most, then the merchant decides. */
export function Generator({ productId, storeId }: { productId: string; storeId: string }) {
  const tr = useT(), language = useLanguage();
  const [existing, setExisting] = React.useState<LandingPage[] | null>(null);
  const [steps, setSteps] = React.useState<Partial<Record<Step, string>>>({});
  const [page, setPage] = React.useState<LandingPage | null>(null);
  const [asked, setAsked] = React.useState(0);
  const [answer, setAnswer] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState("");
  const state = useShopProduct(productId, page?.storeId ?? null);
  const started = React.useRef(false);

  const start = React.useCallback(async () => {
    if (started.current) return;
    started.current = true;
    setExisting([]); setError("");
    try { setPage(await generateLanding(productId, storeId, (step, detail = "") => setSteps((s) => ({ ...s, [step]: detail })))); } catch (e) { started.current = false; setError(e instanceof Error ? e.message : "Could not create the page."); }
  }, [productId, storeId]);
  // A product that already has a page is never given another one in silence.
  React.useEffect(() => { let open = true; listPages().then((all) => { if (!open) return; const own = all.filter((p) => p.productId === productId && p.template && (!storeId || p.storeId === storeId)); if (own.length) setExisting(own); else void start(); }, (e: Error) => { if (open) setError(e.message); }); return () => { open = false; }; }, [productId, storeId, start]);

  async function keep(next: LandingPage, then?: () => void) { setBusy(true); setError(""); try { await savePage(next); setPage(next); then?.(); } catch (e) { setError(e instanceof Error ? e.message : "Could not save the page."); } finally { setBusy(false); } }
  function addAnswer() {
    if (!page || !answer.trim()) return;
    const a = answersOf(page.blocks!, page.language), t = answer.trim();
    const next = asked === 0 ? { ...a, problems: [t, a.problems[1]] as [string, string] } : asked === 1 ? { ...a, changes: [t, a.changes[1]] as [string, string] } : { ...a, box: t };
    void keep({ ...page, blocks: withAnswers(page.blocks!, next, page.language) }, () => { setAnswer(""); setAsked(asked + 1); });
  }
  const name = state.product?.name ?? tr("Your page");
  const back = <Link href="/landing-pages" className="mb-3 inline-flex items-center gap-1 text-sm text-muted hover:text-ink pointer-coarse:min-h-11"><ArrowLeft className="size-4" /> {tr("All pages")}</Link>;
  const wrong = error && <p role="alert" className="mt-4 rounded-field bg-danger-soft p-3 text-sm text-danger">{tr(error)}</p>;

  if (!existing && !error) return <div className="mx-auto max-w-lg"><Skeleton className="h-72" /></div>;
  if (existing?.length) return (
    <div className="mx-auto max-w-lg">{back}<h1 className="text-3xl font-semibold tracking-tight">{name}</h1>
      <Card className="mt-5 p-5"><h2 className="font-semibold">{tr("This product already has a landing page")}</h2><ul className="mt-3 space-y-2">{existing.map((p) => <li key={p.id} className="flex items-center justify-between gap-3 text-sm"><span className="min-w-0 truncate">/p/{p.slug}</span><Button asChild size="sm"><Link href={`/landing-pages/${p.id}`}>{tr("Open")}</Link></Button></li>)}</ul><Button type="button" variant="outline" className="mt-4" onClick={() => void start()}>{tr("Create another version")}</Button><p className="mt-2 text-xs text-muted">{tr("The page you have stays as it is.")}</p></Card></div>
  );

  const count = STEPS.filter((s) => s in steps).length, ex = EXAMPLES[language][kindOf(state.product?.category ?? "")];
  if (!page || asked < ASK.length) return (
    <div className="mx-auto max-w-lg">{back}
      <h1 className="text-3xl font-semibold tracking-tight">{name}</h1><p className="mt-1 text-muted">{page ? tr("Your draft is saved") : tr("Your page is being prepared")}</p>
      <div role="progressbar" aria-valuemin={0} aria-valuemax={STEPS.length} aria-valuenow={count} aria-label={tr("Your page is being prepared")} className="mt-4 h-2 overflow-hidden rounded-full bg-cream"><div className="h-full rounded-full bg-accent bg-(image:--primary) transition-[width] duration-300" style={{ width: `${(count / STEPS.length) * 100}%` }} /></div>
      <ul aria-live="polite" className="mt-6 space-y-4">{STEPS.map((s) => <li key={s} className={cn("flex items-center gap-3", !(s in steps) && "opacity-40")}>{s in steps ? <Check aria-hidden className="size-5 text-accent-ink" /> : <Loader2 aria-hidden className={cn("size-5", !error && STEPS.indexOf(s) === count && "animate-spin")} />}{s in steps ? tr(DONE[s], { x: tr(steps[s] ?? "") }) : tr(DONE[s], { x: "…" })}</li>)}</ul>
      {wrong}{error && !page && <div className="mt-3 flex gap-2"><Button type="button" variant="outline" onClick={() => void start()}>{tr("Try again")}</Button><Button asChild variant="outline"><Link href={`/products/${productId}`}>{tr("Open the product")}</Link></Button></div>}
      {page && (
        <Card className="mt-7 p-5">
          <h2 className="text-lg font-semibold">{asked === ASK.length - 1 ? tr("One question to finish") : tr("A question, if you like ({a} of {b})", { a: asked + 1, b: ASK.length })}</h2>
          <label htmlFor="answer" className="mt-1 block text-muted">{tr(ASK[asked])}</label>
          <Textarea id="answer" key={asked} value={answer} maxLength={asked === 2 ? 400 : 70} placeholder={`${tr("Example:")} ${[ex.problem[0], ex.change[0], ex.box][asked]}`} onChange={(e) => setAnswer(e.target.value)} className="mt-3 min-h-16 text-base sm:text-base" />
          <div className="mt-4 grid grid-cols-2 gap-3"><Button type="button" variant="outline" size="lg" disabled={busy} onClick={() => { setAnswer(""); setAsked(asked + 1); }}>{tr("Skip")}</Button><Button type="button" size="lg" disabled={busy || !answer.trim()} onClick={addAnswer}>{tr("Add")}</Button></div>
        </Card>
      )}
    </div>
  );

  const seen = pageAsSeen(page, state), w = wordsOf(page.language), problems = landingProblems(page.blocks!, { storeId: page.storeId, shop: state.shop, onSale: state.onSale });
  const pictures = new Set(page.blocks!.flatMap((b) => [b.photo, ...(b.items ?? []).map((i) => i.photo)]).filter(Boolean)).size;
  const missing = clarity(page.blocks!, { guarantees: promises(state.shop?.guarantee, w).length, photos: pictures, screens: 0, delivery: true }, page.language).filter((c) => !c.ok);
  const online = page.status === "published";
  return (
    <div className="mx-auto max-w-lg">{back}
      <h1 className="text-3xl font-semibold tracking-tight">{online ? tr("Your page is online") : tr("Your page is ready")}</h1>
      <div className="mx-auto mt-5 h-[27rem] w-56 overflow-hidden rounded-3xl" aria-hidden>{seen && !state.loading && <div inert style={{ width: 390, zoom: 224 / 390, "--screen": "760px" } as React.CSSProperties}><LandingFrame style={seen.style} language={seen.language}><Landing preview page={{ ...seen, blocks: seen.blocks.slice(0, 1) }} /></LandingFrame></div>}</div>
      {missing.length > 0 && !online && <Card className="mt-5 p-5"><h2 className="text-lg font-semibold">{missing.length === 1 ? tr("1 thing is missing") : tr("{n} things are missing", { n: missing.length })}</h2><ul className="mt-2">{missing.map((m) => <li key={m.label} className="flex min-h-11 items-center justify-between gap-3">{tr(m.label)}<Link href={`/landing-pages/${page.id}`} aria-label={`${tr("Add")}: ${tr(m.label)}`} className="flex min-h-11 items-center font-medium text-accent-ink">{tr("Add")}</Link></li>)}</ul><p className="mt-1 text-sm text-muted">{tr("These parts stay hidden until then.")}</p></Card>}
      {problems.length > 0 && !online && !state.loading && <Card className="mt-4 p-5"><h2 className="font-semibold">{tr("Before you can publish")}</h2><ul className="mt-2 list-disc space-y-1 pl-5 text-sm">{problems.map((m) => <li key={m}>{tr(m)}</li>)}</ul></Card>}
      {wrong}
      <div className="mt-5 grid grid-cols-2 gap-3"><Button asChild variant="outline" size="lg"><Link href={`/landing-pages/${page.id}`}>{tr("Edit")}</Link></Button>{online ? <Button asChild size="lg"><a href={`/p/${page.slug}`} target="_blank" rel="noreferrer">{tr("Open")}</a></Button> : <Button type="button" size="lg" disabled={busy || state.loading || problems.length > 0} onClick={() => void keep({ ...page, status: "published", publishedAt: new Date().toISOString() })}>{tr("Publish")}</Button>}</div>
    </div>
  );
}
