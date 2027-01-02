"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft, Check, Loader2 } from "lucide-react";
import { useT } from "@/lib/i18n/use-t";
import { useLanguage } from "@/lib/language";
import { PaletteChoice, PhotoTips, usePhotoReads } from "@/components/landing-editor/photo-help";
import { pageAsSeen, useShopProduct } from "@/components/landing-editor/use-shop-product";
import { Landing } from "@/components/themes/landing/landing";
import { LandingFrame } from "@/components/themes/landing/landing-frame";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Label, Select, Textarea } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { allVariants } from "@/lib/products/variants-repository";
import { askWriter, writerStatus, type WriterStatus } from "@/lib/landing/ask";
import { paletteOf } from "@/lib/landing/palette";
import { answersOf, choiceOf, clarity, landingProblems, blocksFor, modelFor, MODELS, withAnswers, wouldLose, type Model } from "@/lib/landing/blocks";
import { generateLanding, STEPS, type Step } from "@/lib/landing/generate";
import { EXAMPLES, kindOf, promises, wordsOf } from "@/lib/landing/words";
import { CONSENT_LABEL, CONSENT_VERSION } from "@/lib/launch/consent";
import { productRepository } from "@/lib/products";
import { formatPrice } from "@/lib/storefront/price";
import { getPage, listPages, savePage } from "@/lib/storefront/repository";
import type { LandingPage } from "@/lib/storefront/types";
import { readyThemes, themeOf, type ThemeId } from "@/lib/themes/registry";
import { cn } from "@/lib/utils";
import { Review } from "./review";

const DONE: Record<Step, string> = { photos: "Photos placed", color: "Colour found: {x}", price: "Price and offers added", texts: "Texts written with your description", form: "Form connected" };
const ASK = ["What annoys your customers, before having this product?", "What does this product change for them?", "What is in the parcel?"];
const AGREED = "storavid-ai-consent";
type Stage = "choose" | "making" | "questions" | "review" | "ready";

/** The draft is made first, from the product alone. Then the merchant writes, or lets the AI propose; both end on the same page. */
export function Generator({ productId, storeId, pageId = "" }: { productId: string; storeId: string; /** An existing page to go on with. */ pageId?: string }) {
  const tr = useT(), language = useLanguage();
  const [existing, setExisting] = React.useState<LandingPage[] | null>(null);
  const [stage, setStage] = React.useState<Stage>("choose");
  const [steps, setSteps] = React.useState<Partial<Record<Step | "ai", string>>>({});
  const [withAi, setWithAi] = React.useState(false);
  const [page, setPage] = React.useState<LandingPage | null>(null);
  const [asked, setAsked] = React.useState(0);
  const [answer, setAnswer] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState("");
  /** Said when the AI could not help: the page is there all the same. */
  const [fallback, setFallback] = React.useState("");
  const [status, setStatus] = React.useState<WriterStatus | null>(null);
  const [agreed, setAgreed] = React.useState(false);
  const product = page?.productId ?? productId;
  const state = useShopProduct(product, page?.storeId ?? (storeId || null));
  const lock = React.useRef(false);
  const reads = usePhotoReads(stage === "ready" ? state.product : null);
  /** Empty until the merchant chooses: the product and its shop then decide. */
  const [chosen, setChosen] = React.useState<{ model?: Model; style?: ThemeId }>({});
  const model = chosen.model ?? modelFor((state.view?.product.variants ?? []).map((v) => ({ ...v, imageId: v.photo === null ? null : String(v.photo) }))), style = chosen.style ?? themeOf(state.shop?.theme)?.id ?? "pousse";
  const country = state.store?.country ?? "";

  React.useEffect(() => { try { setAgreed(localStorage.getItem(AGREED) === CONSENT_VERSION); } catch { /* asked again */ } }, []);
  React.useEffect(() => { if (state.loading) return; let open = true; void writerStatus(country).then((s) => { if (open) setStatus(s); }); return () => { open = false; }; }, [country, state.loading]);
  // A product that already has a page is never given another one in silence.
  React.useEffect(() => {
    let open = true;
    const fail = (e: Error) => { if (open) { setError(e.message); setExisting([]); } };
    if (pageId) getPage(pageId).then((p) => { if (!open) return; setExisting([]); if (p?.template) { setPage(p); if (p.proposal) setStage("review"); } else setError("It may have been deleted."); }, fail);
    else listPages().then((all) => { if (open) setExisting(all.filter((p) => p.productId === productId && p.template && (!storeId || p.storeId === storeId))); }, fail);
    return () => { open = false; };
  }, [productId, storeId, pageId]);

  async function save(next: LandingPage) { await savePage(next); setPage(next); return next; }
  const attempt = async (work: () => Promise<void>) => { setBusy(true); setError(""); try { await work(); } catch (e) { setError(e instanceof Error ? e.message : "Could not save the page."); } finally { setBusy(false); } };

  async function start(ai: boolean) {
    if (lock.current) return;
    lock.current = true;
    setWithAi(ai); setStage("making"); setError(""); setFallback("");
    try {
      const made = page ?? await generateLanding(productId, storeId, { model, style }, (step, detail = "") => setSteps((s) => ({ ...s, [step]: detail })));
      setPage(made);
      if (!ai) { setAsked(0); return setStage("questions"); }
      try { localStorage.setItem(AGREED, CONSENT_VERSION); } catch { /* asked again next time */ }
      const [own, variants] = await Promise.all([productRepository.list().then((l) => l.find((p) => p.id === made.productId)!), allVariants()]);
      try {
        const proposal = await askWriter(made, own, variants.get(own.id) ?? [], formatPrice(made.price, made.currency, made.language), country);
        // Kept at once: coming back later never asks the AI again.
        await save({ ...made, proposal });
        setSteps((s) => ({ ...s, ai: "" }));
        setStage("review");
      } catch (e) { setFallback(e instanceof Error ? e.message : "The AI does not answer right now. Your page is made with our model sentences."); setAsked(0); setStage("questions"); }
      void writerStatus(country).then(setStatus);
    } catch (e) { setError(e instanceof Error ? e.message : "Could not create the page."); } finally { lock.current = false; }
  }
  const addAnswer = () => attempt(async () => {
    if (!page || !answer.trim()) return;
    const a = answersOf(page.blocks!, page.language), t = answer.trim();
    const next = asked === 0 ? { ...a, problems: [t, a.problems[1]] as [string, string] } : asked === 1 ? { ...a, changes: [t, a.changes[1]] as [string, string] } : { ...a, box: t };
    await save({ ...page, blocks: withAnswers(page.blocks!, next, page.language) });
    setAnswer(""); step();
  });
  const step = () => { if (asked + 1 < ASK.length) setAsked(asked + 1); else setStage("ready"); };

  const name = state.product?.name ?? tr("Your page");
  const back = <Link href="/landing-pages" className="mb-3 inline-flex items-center gap-1 text-sm text-muted hover:text-ink pointer-coarse:min-h-11"><ArrowLeft className="size-4" /> {tr("All pages")}</Link>;
  const wrong = error && <p role="alert" className="mt-4 rounded-field bg-danger-soft p-3 text-sm text-danger">{tr(error)}</p>;
  const title = (text: string, under?: string) => <><h1 className="text-3xl font-semibold tracking-tight">{text}</h1>{under && <p className="mt-1 text-muted">{under}</p>}</>;
  const frame = (children: React.ReactNode) => <div className="mx-auto max-w-lg pb-10">{back}{children}</div>;

  if (!existing || (pageId && !page && !error)) return <div className="mx-auto max-w-lg"><Skeleton className="h-72" /></div>;
  if (existing.length > 0) return frame(<>{title(name)}
    <Card className="mt-5 p-5"><h2 className="font-semibold">{tr("This product already has a landing page")}</h2><ul className="mt-3 space-y-2">{existing.map((p) => <li key={p.id} className="flex items-center justify-between gap-3 text-sm"><span className="min-w-0 truncate">/p/{p.slug}</span><Button asChild size="sm"><Link href={`/landing-pages/${p.id}`}>{tr("Open")}</Link></Button></li>)}</ul><Button type="button" variant="outline" className="mt-4" onClick={() => setExisting([])}>{tr("Create another version")}</Button><p className="mt-2 text-xs text-muted">{tr("The page you have stays as it is.")}</p></Card></>);

  if (stage === "choose") {
    const open = !!status?.open && status.left !== 0;
    return frame(<>{title(name, tr(status?.ready ? "How would you like to make the page?" : "The page and its colours are made for you. You add your words."))}{wrong}
      {!page && !state.loading && <div className="mt-5 grid grid-cols-2 gap-3"><div><Label htmlFor="g-model">{tr("Page model")}</Label><Select id="g-model" value={model} onChange={(e) => setChosen({ ...chosen, model: e.target.value as Model })}>{MODELS.map((m) => <option key={m.id} value={m.id}>{tr(m.label)}</option>)}</Select></div><div><Label htmlFor="g-style">{tr("Style")}</Label><Select id="g-style" value={style} onChange={(e) => setChosen({ ...chosen, style: e.target.value as ThemeId })}>{readyThemes.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</Select></div><p className="col-span-2 text-sm text-muted">{tr(MODELS.find((m) => m.id === model)!.hint)}</p></div>}
      {status?.ready && <Card className={cn("mt-5 p-5", open && "border-accent")}><h2 className="text-lg font-semibold">{tr("With the AI")}</h2><p className="mt-1 text-muted">{tr("It writes the texts and looks for photos of the problem. You approve before anything is used.")}</p>
        {!status.open && <p className="mt-3 text-sm text-accent-ink">{tr("The AI is not available for this shop. You can write the page yourself.")}</p>}
        {status.open && status.left === 0 && <p className="mt-3 text-sm text-accent-ink">{tr("You have used your AI pages for today. Come back tomorrow, or write it yourself.")}</p>}
        {open && <><p className="mt-3 text-sm text-muted">{tr("The name, the description, the price, the variants and one photo of the product go to {x}, which may reuse them. Never a customer or an order.", { x: status!.service })}</p>{!agreed && <label className="mt-3 flex items-start gap-3 text-sm"><input type="checkbox" onChange={(e) => setAgreed(e.target.checked)} checked={agreed} className="mt-0.5 size-4 shrink-0 accent-[var(--color-accent)]" />{tr(CONSENT_LABEL)}</label>}</>}
        <Button type="button" size="lg" className="mt-4 h-13 w-full text-base" disabled={!open || !agreed} onClick={() => void start(true)}>{tr("Generate with the AI")}</Button></Card>}
      <Card className="mt-4 p-5">{status?.ready && <h2 className="text-lg font-semibold">{tr("Myself")}</h2>}<p className="mt-1 text-muted">{tr("You write your texts and add your photos. The page and the colour are already done.")}</p><Button type="button" variant="outline" size="lg" className="mt-4 h-13 w-full text-base" onClick={() => void start(false)}>{tr("Fill it in myself")}</Button></Card>
      {status?.ready && <p className="mt-5 text-muted">{tr("You can go from one to the other at any time.")}</p>}
      {status?.ready && open && status!.left !== null && <p className="mt-3 text-muted">{status!.left === 1 ? tr("1 AI page left today.") : tr("{n} AI pages left today.", { n: status!.left })}</p>}</>);
  }

  if (stage === "review" && page?.proposal && state.product) {
    const fresh = blocksFor(page.template || "routine", state.product, page.language, page.voice), own = page.blocks!.some((b) => wouldLose(b, fresh.find((f) => f.type === b.type)));
    return frame(<>{title(tr("To check"), name)}<div className="mt-5"><Review key={page.id} page={page} proposal={page.proposal} hasDescription={!!state.product.description.trim()} photo={state.product.images[0]?.url ?? ""} stock={!!status?.photos} busy={busy} own={own}
      onLeave={() => void attempt(async () => { await save({ ...page, proposal: null }); setAsked(0); setStage("questions"); })}
      onKeep={async ({ blocks, credits, description }) => { const about = !state.product!.description.trim() && description ? blocks.map((b) => (b.type === "show" && !b.text ? { ...b, text: description.slice(0, 130) } : b)) : blocks; await save({ ...page, blocks: about, credits, proposal: null }); setStage("ready"); }} /></div></>);
  }

  if (stage !== "ready") {
    const list: (Step | "ai")[] = withAi && !fallback ? [...STEPS, "ai"] : [...STEPS], ready = (s: Step | "ai") => s in steps || (!!page && s !== "ai"), count = list.filter(ready).length;
    const ex = EXAMPLES[language][kindOf(state.product?.category ?? "")];
    return frame(<>{title(name, page ? tr("Your draft is saved") : tr("Your page is being prepared"))}
      <div role="progressbar" aria-valuemin={0} aria-valuemax={list.length} aria-valuenow={count} aria-label={tr("Your page is being prepared")} className="mt-4 h-2 overflow-hidden rounded-full bg-cream"><div className="h-full rounded-full bg-accent bg-(image:--primary) transition-[width] duration-300" style={{ width: `${(count / list.length) * 100}%` }} /></div>
      <ul aria-live="polite" className="mt-6 space-y-4">{list.map((s, i) => <li key={s} className={cn("flex items-center gap-3", !ready(s) && "opacity-50")}>{ready(s) ? <Check aria-hidden className="size-5 text-accent-ink" /> : <Loader2 aria-hidden className={cn("size-5", !error && i === count && "animate-spin")} />}{s === "ai" ? tr("The AI is writing") : tr(DONE[s], { x: tr(steps[s] ?? "") || "…" })}</li>)}</ul>
      {fallback && <p role="status" className="mt-5 rounded-field bg-cream p-3 text-sm">{tr(fallback)}</p>}
      {wrong}{error && !page && <div className="mt-3 flex gap-2"><Button type="button" variant="outline" onClick={() => void start(withAi)}>{tr("Try again")}</Button><Button asChild variant="outline"><Link href={`/products/${product}`}>{tr("Open the product")}</Link></Button></div>}
      {stage === "questions" && (
        <Card className="mt-7 p-5">
          <h2 className="text-lg font-semibold">{asked === ASK.length - 1 ? tr("One question to finish") : tr("A question, if you like ({a} of {b})", { a: asked + 1, b: ASK.length })}</h2>
          <label htmlFor="answer" className="mt-1 block text-muted">{tr(ASK[asked])}</label>
          <Textarea id="answer" key={asked} value={answer} maxLength={asked === 2 ? 400 : 70} placeholder={`${tr("Example:")} ${[ex.problem[0], ex.change[0], ex.box][asked]}`} onChange={(e) => setAnswer(e.target.value)} className="mt-3 min-h-16 text-base sm:text-base" />
          <div className="mt-4 grid grid-cols-2 gap-3"><Button type="button" variant="outline" size="lg" disabled={busy} onClick={() => { setAnswer(""); step(); }}>{tr("Skip")}</Button><Button type="button" size="lg" disabled={busy || !answer.trim()} onClick={() => void addAnswer()}>{tr("Add")}</Button></div>
        </Card>
      )}</>);
  }

  if (!page) return null;
  const seen = pageAsSeen(page, state), w = wordsOf(page.language), problems = landingProblems(page.blocks!, { storeId: page.storeId, shop: state.shop, onSale: state.onSale });
  const pictures = new Set(page.blocks!.flatMap((b) => [b.photo, ...(b.items ?? []).map((i) => i.photo)]).filter(Boolean)).size;
  const missing = clarity(page.blocks!, { guarantees: promises(state.shop?.guarantee, w).length, photos: pictures, screens: 0, delivery: true }, page.language).filter((c) => !c.ok);
  const online = page.status === "published";
  return frame(<>
    {title(online ? tr("Your page is online") : tr("Your page is ready"))}
    {fallback && <p role="status" className="mt-3 rounded-field bg-cream p-3 text-sm">{tr(fallback)}</p>}
    <div className="mx-auto mt-5 h-[27rem] w-56 overflow-hidden rounded-3xl" aria-hidden>{seen && !state.loading && <div inert style={{ width: 390, zoom: 224 / 390, "--screen": "760px" } as React.CSSProperties}><LandingFrame style={seen.style} language={seen.language}><Landing preview page={{ ...seen, blocks: seen.blocks.slice(0, 1) }} /></LandingFrame></div>}</div>
    {!online && state.product && <Card className="mt-5 space-y-4 p-5"><PhotoTips page={page} product={state.product} reads={reads} choices={choiceOf(state.view?.product.variants ?? [])?.values ?? []} change={(patch) => void attempt(async () => { await save({ ...page, ...patch }); })} />
      <div><h2 className="mb-2 text-lg font-semibold">{reads[state.product.images[0]?.id]?.kind === "many" ? tr("This product has several colours. Choose the one you prefer.") : tr("Not the right colour?")}</h2><PaletteChoice found={reads[state.product.images[0]?.id]?.found ?? []} value={page.palette?.source === "theme" ? undefined : page.palette?.color} onPick={(c) => void attempt(async () => { await save({ ...page, palette: { ...page.palette, source: "hand", color: c, tokens: paletteOf(c, page.palette?.mood) } }); })} /></div></Card>}
    {missing.length > 0 && !online && <Card className="mt-5 p-5"><h2 className="text-lg font-semibold">{missing.length === 1 ? tr("1 thing is missing") : tr("{n} things are missing", { n: missing.length })}</h2><ul className="mt-2">{missing.map((m) => <li key={m.label} className="flex min-h-11 items-center justify-between gap-3">{tr(m.label)}<Link href={`/landing-pages/${page.id}`} aria-label={`${tr("Add")}: ${tr(m.label)}`} className="flex min-h-11 items-center font-medium text-accent-ink">{tr("Add")}</Link></li>)}</ul><p className="mt-1 text-sm text-muted">{tr("These parts stay hidden until then.")}</p></Card>}
    {problems.length > 0 && !online && !state.loading && <Card className="mt-4 p-5"><h2 className="font-semibold">{tr("Before you can publish")}</h2><ul className="mt-2 list-disc space-y-1 pl-5 text-sm">{problems.map((m) => <li key={m}>{tr(m)}</li>)}</ul></Card>}
    {wrong}
    <div className="mt-5 grid grid-cols-2 gap-3"><Button asChild variant="outline" size="lg"><Link href={`/landing-pages/${page.id}`}>{tr("Edit")}</Link></Button>{online ? <Button asChild size="lg"><a href={`/p/${page.slug}`} target="_blank" rel="noreferrer">{tr("Open")}</a></Button> : <Button type="button" size="lg" disabled={busy || state.loading || problems.length > 0} onClick={() => void attempt(async () => { await save({ ...page, status: "published", publishedAt: new Date().toISOString() }); })}>{tr("Publish")}</Button>}</div>
    {!online && <p className="mt-4 text-center"><button type="button" onClick={() => { setSteps({}); setFallback(""); setStage("choose"); }} className="min-h-11 text-sm text-muted underline underline-offset-4">{status?.ready ? tr("Go on with the AI, or by yourself") : tr("Go on with the questions")}</button></p>}
  </>);
}
