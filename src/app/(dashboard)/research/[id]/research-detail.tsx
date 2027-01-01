"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, ArrowLeft, ExternalLink, Loader2, PackagePlus, Telescope, Trash2 } from "lucide-react";
import { useT } from "@/lib/i18n/use-t";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { FormField } from "@/components/ui/form-field";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { currencyLabel } from "@/lib/currency";
import { categories } from "@/lib/products/options";
import { COST_FIELDS, forCountry, liveCosts, readDraft, sourceError, toDraft, type ResearchDraft } from "@/lib/research/draft";
import { factText, marketNames, searchLinks, type MarketFact } from "@/lib/research/markets";
import { addResearch, addSource, deleteResearch, deleteSource, getResearch, saveToProducts, updateResearch } from "@/lib/research/repository";
import { CRITERIA, profitOf, scoreOf, verdictOf } from "@/lib/research/score";
import { SOURCE_KINDS, STAGES, type RatedCriterion, type Research, type Source, type SourceInput, type Stage } from "@/lib/research/types";
import { cn, formatCurrency, formatDate } from "@/lib/utils";
import { SearchLinks } from "../research-view";

const today = () => new Date().toLocaleDateString("sv-SE");
const message = (e: unknown, other: string) => (e instanceof Error ? e.message : other);

function Market({ country }: { country: string }) {
  const tr = useT();
  const [state, setState] = React.useState<{ facts?: MarketFact[]; error?: string }>({});
  const [attempt, setAttempt] = React.useState(0);
  React.useEffect(() => {
    const stop = new AbortController();
    setState({});
    fetch(`/api/research/market?country=${encodeURIComponent(country)}`, { signal: stop.signal })
      .then(async (res) => setState(await res.json()))
      .catch(() => { if (!stop.signal.aborted) setState({ error: "Could not load the country data." }); });
    return () => stop.abort();
  }, [country, attempt]);
  return (
    <Card>
      <CardHeader><CardTitle>{tr("{country} at a glance", { country: tr(country) })}</CardTitle></CardHeader>
      <CardContent>
        {state.error ? <><p className="text-sm text-muted">{tr(state.error)}</p><Button variant="outline" size="sm" className="mt-3" onClick={() => setAttempt(attempt + 1)}>{tr("Try again")}</Button></> : !state.facts ? <Skeleton className="h-24" /> : (
          <dl className="space-y-2.5">
            {state.facts.map((f) => (
              <div key={f.id} className="flex items-baseline justify-between gap-3 text-sm">
                <dt className="text-muted">{tr(f.label)}</dt>
                <dd className="text-right"><span className="font-medium">{factText(f.id, f.value)}</span> <a href={f.url} target="_blank" rel="noopener noreferrer" className="text-xs text-muted underline underline-offset-2">{tr("World Bank, {year}", { year: f.year })}</a></dd>
              </div>
            ))}
          </dl>
        )}
        <p className="mt-4 text-xs text-muted">{tr("This describes the country, not the demand for this product. Income is adjusted for local prices.")}</p>
      </CardContent>
    </Card>
  );
}

const noSource = (): SourceInput => ({ kind: "demand", finding: "", url: "", seenOn: today() });

function Sources({ researchId, sources, onChange }: { researchId: string; sources: Source[]; onChange: (s: Source[]) => void }) {
  const tr = useT();
  const [form, setForm] = React.useState(noSource);
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    const problem = sourceError(form, today());
    setError(problem);
    if (problem) return;
    setBusy(true);
    try {
      onChange([await addSource(researchId, form), ...sources]);
      setForm({ ...noSource(), kind: form.kind });
    } catch (e) { setError(message(e, "Could not save the source.")); } finally { setBusy(false); }
  }
  async function remove(id: string) {
    setError(null);
    try { await deleteSource(id); onChange(sources.filter((s) => s.id !== id)); } catch (e) { setError(message(e, "Could not delete the source.")); }
  }

  return (
    <>
      <form onSubmit={add} className="grid gap-4 sm:grid-cols-2">
        <FormField id="finding" label={tr("What you saw")} className="sm:col-span-2">
          <Textarea id="finding" value={form.finding} maxLength={500} className="min-h-16" onChange={(e) => setForm({ ...form, finding: e.target.value })} placeholder={tr("For example: 4 pages advertise it, the oldest since March")} />
        </FormField>
        <FormField id="source-url" label={tr("Link")} className="sm:col-span-2">
          <Input id="source-url" type="url" inputMode="url" value={form.url} maxLength={2000} onChange={(e) => setForm({ ...form, url: e.target.value })} placeholder="https://" />
        </FormField>
        <FormField id="source-kind" label={tr("It is about")}>
          <Select id="source-kind" value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value as SourceInput["kind"] })}>
            {SOURCE_KINDS.map((k) => <option key={k.id} value={k.id}>{tr(k.label)}</option>)}
          </Select>
        </FormField>
        <FormField id="seen-on" label={tr("Seen on")}>
          <Input id="seen-on" type="date" max={today()} value={form.seenOn} onChange={(e) => setForm({ ...form, seenOn: e.target.value })} />
        </FormField>
        {error && <p role="alert" className="text-sm text-danger sm:col-span-2">{tr(error)}</p>}
        <div className="sm:col-span-2"><Button type="submit" variant="outline" disabled={busy}>{busy && <Loader2 className="animate-spin" />} {tr("Add source")}</Button></div>
      </form>
      {sources.length > 0 && (
        <ul className="mt-5 divide-y divide-line border-t border-line">
          {sources.map((s) => (
            <li key={s.id} className="flex items-start gap-3 py-3">
              <div className="min-w-0 flex-1">
                <p className="break-words text-sm">{s.finding}</p>
                <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                  <Badge>{tr(SOURCE_KINDS.find((k) => k.id === s.kind)!.label)}</Badge>
                  <a href={s.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 underline underline-offset-2">{new URL(s.url).hostname.replace(/^www\./, "")}<ExternalLink className="size-3" /></a>
                  <span>{tr("Seen {x}", { x: formatDate(s.seenOn) })}</span>
                </p>
              </div>
              <Button variant="ghost" size="icon" aria-label={tr("Delete source: {finding}", { finding: s.finding })} onClick={() => void remove(s.id)}><Trash2 /></Button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export function ResearchDetail({ id }: { id: string }) {
  const tr = useT();
  const router = useRouter();
  const [saved, setSaved] = React.useState<Research | null | undefined>(undefined);
  const [draft, setDraft] = React.useState<ResearchDraft | null>(null);
  const [sources, setSources] = React.useState<Source[]>([]);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [notice, setNotice] = React.useState<{ text: string; bad?: boolean } | null>(null);
  const [busy, setBusy] = React.useState<"save" | "product" | "copy" | "delete" | null>(null);
  const [asking, setAsking] = React.useState(false);
  const [copyTo, setCopyTo] = React.useState("");

  const load = React.useCallback(async () => {
    setLoadError(null);
    try {
      const found = await getResearch(id);
      setSaved(found?.research ?? null);
      setDraft(found && toDraft(found.research));
      setSources(found?.sources ?? []);
    } catch (e) { setLoadError(message(e, "Could not load this research.")); }
  }, [id]);
  React.useEffect(() => { void load(); }, [load]);

  const changed = !!saved && !!draft && JSON.stringify(toDraft(saved)) !== JSON.stringify(draft);
  React.useEffect(() => {
    if (!changed) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [changed]);

  const back = <Link href="/research" className="mb-4 inline-flex min-h-11 items-center gap-1.5 text-sm text-muted hover:text-ink sm:min-h-0"><ArrowLeft className="size-4" /> {tr("Product Research")}</Link>;
  if (loadError) return <>{back}<Card><EmptyState icon={AlertTriangle} title={tr("Could not load this research")} description={tr(loadError)}><Button variant="outline" onClick={() => void load()}>{tr("Try again")}</Button></EmptyState></Card></>;
  if (saved === null) return <>{back}<Card><EmptyState icon={Telescope} title={tr("Research not found")} description={tr("It may have been deleted.")} /></Card></>;
  if (!saved || !draft) return <>{back}<Skeleton className="h-96" /></>;

  const set = (patch: Partial<ResearchDraft>) => { setDraft({ ...draft, ...patch }); setNotice(null); };
  const costs = liveCosts(draft);
  const profit = profitOf(costs);
  const score = scoreOf({ ...costs, ratings: draft.ratings }, sources);
  const verdict = verdictOf(score);
  const money = (n: number) => formatCurrency(Math.abs(n) < 100 ? Math.round(n * 100) / 100 : Math.round(n), draft.currency);

  /** Null when something has to be corrected first. */
  async function save(): Promise<Research | null> {
    const { input, errors } = readDraft(draft!);
    setErrors(errors);
    if (Object.keys(errors).length) { setNotice({ text: "Correct the fields marked in the form.", bad: true }); return null; }
    const next = changed ? await updateResearch(id, input) : saved!;
    setSaved(next);
    setDraft(toDraft(next));
    return next;
  }
  async function run(what: NonNullable<typeof busy>, work: () => Promise<void>, other: string) {
    if (busy) return;
    setBusy(what);
    setNotice(null);
    try { await work(); } catch (e) { setNotice({ text: message(e, other), bad: true }); } finally { setBusy(null); }
  }
  const onSave = () => run("save", async () => { if (await save()) setNotice({ text: "Saved." }); }, "Could not save the research.");
  const onProduct = () => run("product", async () => {
    if (!costs.price) { setErrors({ price: "Add a selling price first." }); setNotice({ text: "Add a selling price first.", bad: true }); return; }
    const r = await save();
    if (!r) return;
    const productId = await saveToProducts(r);
    const next = { ...r, productId, stage: "chosen" as const };
    setSaved(next);
    setDraft(toDraft(next));
    setNotice({ text: "Saved in Products as a draft. Add photos there before you sell it." });
  }, "Could not save the product.");
  const onCopy = () => run("copy", async () => {
    const r = await save();
    if (r) router.push(`/research/${(await addResearch(forCountry(r, copyTo))).id}`);
  }, "Could not copy the research.");
  const onDelete = () => run("delete", async () => { await deleteResearch(id); router.push("/research"); }, "Could not delete the research.").finally(() => setAsking(false));

  return (
    <>
      {back}
      <PageHeader plain title={saved.name} description={tr("{country}, prices in {currency}", { country: tr(saved.targetCountry), currency: tr(currencyLabel(saved.currency)) })} actions={<>
        {saved.productId
          ? <Button asChild variant="outline"><Link href={`/products/${saved.productId}`}>{tr("Open the product")}</Link></Button>
          : <Button variant="outline" disabled={!!busy} onClick={onProduct}>{busy === "product" ? <Loader2 className="animate-spin" /> : <PackagePlus />} {tr("Save to Products")}</Button>}
        <Button disabled={!!busy || !changed} onClick={onSave}>{busy === "save" && <Loader2 className="animate-spin" />} {changed ? tr("Save changes") : tr("Saved")}</Button>
      </>} />
      {notice && <p role={notice.bad ? "alert" : "status"} className={cn("mb-4 text-sm", notice.bad ? "text-danger" : "text-success")}>{tr(notice.text)}</p>}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-6">
          <Card>
            <CardHeader><CardTitle>{tr("The product and the problem it solves")}</CardTitle></CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <FormField id="name" label={tr("Product")} error={errors.name}><Input id="name" value={draft.name} maxLength={120} aria-invalid={!!errors.name} onChange={(e) => set({ name: e.target.value })} /></FormField>
              <FormField id="category" label={tr("Category")}>
                <Select id="category" value={draft.category} onChange={(e) => set({ category: e.target.value })}><option value="">{tr("Not chosen")}</option>{categories.map((c) => <option key={c} value={c}>{tr(c)}</option>)}</Select>
              </FormField>
              <FormField id="problem" label={tr("Problem")} className="sm:col-span-2"><Textarea id="problem" value={draft.problem} maxLength={1000} onChange={(e) => set({ problem: e.target.value })} placeholder={tr("What is hard or annoying for the buyer today?")} /></FormField>
              <FormField id="solution" label={tr("How the product solves it")} className="sm:col-span-2"><Textarea id="solution" value={draft.solution} maxLength={1000} onChange={(e) => set({ solution: e.target.value })} /></FormField>
              <FormField id="painPoints" label={tr("What buyers complain about")} hint={tr("One per line")} error={errors.painPoints} className="sm:col-span-2"><Textarea id="painPoints" value={draft.painPoints} aria-invalid={!!errors.painPoints} onChange={(e) => set({ painPoints: e.target.value })} /></FormField>
              <FormField id="audience" label={tr("Who buys it")}><Input id="audience" value={draft.audience} maxLength={300} onChange={(e) => set({ audience: e.target.value })} /></FormField>
              <FormField id="stage" label={tr("Stage")}><Select id="stage" value={draft.stage} onChange={(e) => set({ stage: e.target.value as Stage })}>{STAGES.map((s) => <option key={s.id} value={s.id}>{tr(s.label)}</option>)}</Select></FormField>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>{tr("Evidence")}</CardTitle></CardHeader>
            <CardContent>
              <p className="mb-3 text-sm text-muted">{tr("Open a site, look, then write down what you saw with its link. Demand and competition count in the score only when they have a source.")}</p>
              <SearchLinks links={searchLinks(saved.targetCountry, draft.name)} />
              <div className="mt-6 border-t border-line pt-5"><Sources researchId={id} sources={sources} onChange={setSources} /></div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>{tr("Costs and profit")}</CardTitle></CardHeader>
            <CardContent>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {COST_FIELDS.map((f) => (
                  <FormField key={f.id} id={f.id} label={tr(f.label)} error={errors[f.id]}>
                    <Input id={f.id} inputMode="decimal" value={draft.costs[f.id]} aria-invalid={!!errors[f.id]} onChange={(e) => set({ costs: { ...draft.costs, [f.id]: e.target.value } })} />
                    {!errors[f.id] && <p className="mt-1 text-xs text-muted">{tr(f.hint)}</p>}
                  </FormField>
                ))}
              </div>
              <div className="mt-5 rounded-field bg-cream p-4 text-sm">
                {profit ? <p>{tr("Kept from 100 orders placed:")} <strong className={cn("font-semibold", profit.per100 <= 0 && "text-accent-ink")}>{money(profit.per100)}</strong>. {tr("That is {amount} per delivered order, or {percent}% of the money collected.", { amount: money(profit.perDelivered), percent: Math.round(profit.margin * 100) })}</p>
                  : <p className="text-muted">{tr("Fill in all six numbers to see the profit. Enter 0 where there is no cost.")}</p>}
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader><CardTitle>{tr("Score")}</CardTitle>{verdict && <Badge tone={verdict.tone}>{tr(verdict.label)}</Badge>}</CardHeader>
            <CardContent>
              <p className="text-sm text-muted"><span className="text-3xl font-semibold tabular-nums text-ink">{score.points}</span> {tr("of {possible} points", { possible: score.possible })}{!score.complete && `. ${tr("The advice appears when all six count.")}`}</p>
              <ul className="mt-5 space-y-5">
                {score.lines.map((l) => {
                  const c = CRITERIA.find((x) => x.id === l.id)!;
                  return (
                    <li key={l.id}>
                      <div className="flex items-baseline justify-between gap-3 text-sm"><span id={`c-${l.id}`} className="font-medium">{tr(c.label)}</span><span className="tabular-nums text-muted">{l.state === "counted" ? Math.round(l.points) : "–"} / {c.weight}</span></div>
                      <p className="mt-0.5 text-xs text-muted">{tr(c.question)}</p>
                      {l.id !== "profit" && (
                        <div role="group" aria-labelledby={`c-${l.id}`} className="mt-2 grid grid-cols-5 gap-1">
                          {[1, 2, 3, 4, 5].map((n) => (
                            <button key={n} type="button" aria-pressed={draft.ratings[l.id as RatedCriterion] === n} title={n === 1 ? tr(c.low) : n === 5 ? tr(c.high) : undefined}
                              onClick={() => { const ratings = { ...draft.ratings }; if (ratings[l.id as RatedCriterion] === n) delete ratings[l.id as RatedCriterion]; else ratings[l.id as RatedCriterion] = n; set({ ratings }); }}
                              className={cn("h-9 rounded-md border text-sm transition-colors pointer-coarse:h-11", draft.ratings[l.id as RatedCriterion] === n ? "border-accent bg-accent text-on-accent" : "border-line hover:bg-cream")}>{n}</button>
                          ))}
                        </div>
                      )}
                      <p className="mt-1.5 flex justify-between text-xs text-muted">{l.id === "profit" ? <span>{l.rating === null ? tr("Fill in the costs") : tr("{rating} out of 5", { rating: l.rating })}</span> : <><span>{tr(c.low)}</span><span>{tr(c.high)}</span></>}</p>
                      {l.state === "needs-source" && <p className="mt-1 text-xs text-accent-ink">{tr("Add a {x} source so this counts.", { x: tr(SOURCE_KINDS.find((k) => k.id === c.needs)!.label).toLowerCase() })}</p>}
                    </li>
                  );
                })}
              </ul>
            </CardContent>
          </Card>

          <Market country={saved.targetCountry} />

          <Card>
            <CardHeader><CardTitle>{tr("Another country")}</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-muted">{tr("Copies the product and its problem. Prices, costs and sources start empty, because they differ by country.")}</p>
              <Select aria-label={tr("Copy to country")} value={copyTo} onChange={(e) => setCopyTo(e.target.value)}><option value="">{tr("Choose a country")}</option>{marketNames.filter((c) => c !== saved.targetCountry).map((c) => <option key={c} value={c}>{tr(c)}</option>)}</Select>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" disabled={!copyTo || !!busy} onClick={onCopy}>{busy === "copy" && <Loader2 className="animate-spin" />} {tr("Copy research")}</Button>
                <Button variant="ghost" disabled={!!busy} onClick={() => setAsking(true)}><Trash2 /> {tr("Delete")}</Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
      <ConfirmDialog open={asking} title={tr("Delete this research?")} description={<>{tr("“{name}” for {country} will be deleted, with its sources.", { name: saved.name, country: tr(saved.targetCountry) })} {saved.productId && tr("The product in Products stays.")}</>} busy={busy === "delete"} onConfirm={onDelete} onCancel={() => setAsking(false)} />
    </>
  );
}
