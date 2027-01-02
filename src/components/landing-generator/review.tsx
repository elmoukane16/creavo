"use client";

import * as React from "react";
import { ChevronDown, ImagePlus, Loader2 } from "lucide-react";
import { useT } from "@/lib/i18n/use-t";
import { PlacePoints } from "@/components/landing-editor/place-points";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label, Textarea } from "@/components/ui/input";
import { answersOf, LIBRARY, withAnswers, type Block } from "@/lib/landing/blocks";
import { findPhotos, keepPhoto, photoUrl, type FoundPhoto } from "@/lib/landing/ask";
import type { Credit } from "@/lib/landing/stock";
import { answersFrom, withProposal, type Proposal, type Version } from "@/lib/landing/writer";
import { wordsOf } from "@/lib/landing/words";
import { validateFile } from "@/lib/products/images";
import { currentUserId, resize, uploadPublic } from "@/lib/shop/media";
import type { LandingPage } from "@/lib/storefront/types";
import { cn } from "@/lib/utils";

type Choice = { kind: "stock"; photo: FoundPhoto } | { kind: "own"; ref: string; url: string } | null;

/** Three to six photos of one annoyance, the merchant's own, or STORAVID's drawings when nothing is found. */
function ProblemPhoto({ problem, query, pageId, stock, value, onChange }: { problem: string; query: string; pageId: string; stock: boolean; value: Choice; onChange: (c: Choice) => void }) {
  const tr = useT();
  const [found, setFound] = React.useState<FoundPhoto[] | null>(null);
  const [at, setAt] = React.useState(1);
  const [state, setState] = React.useState("");
  const input = React.useRef<HTMLInputElement>(null);
  const own = value?.kind === "own" && !value.ref.startsWith("lib:") ? value : null;
  React.useEffect(() => { let open = true; setFound(null); (stock ? findPhotos(query, at) : Promise.resolve([])).then((l) => { if (open) setFound(l.slice(0, 6)); }); return () => { open = false; }; }, [query, at, stock]);
  async function upload(file: File) {
    const bad = validateFile(file);
    if (bad) return setState(bad);
    setState("Uploading…");
    const url = URL.createObjectURL(file);
    try { const ref = await uploadPublic(`${await currentUserId()}/landing/${pageId}/${crypto.randomUUID().slice(0, 12)}`, await resize(url, 900)); onChange({ kind: "own", ref, url }); setState(""); } catch (e) { setState(e instanceof Error ? e.message : "A photo could not be uploaded."); }
  }
  const tile = (key: string, src: string, label: string, on: boolean, pick: () => void) => <button key={key} type="button" aria-label={label} aria-pressed={on} onClick={pick} className={cn("aspect-[6/5] overflow-hidden rounded-field border-2", on ? "border-accent" : "border-transparent")}>{/* eslint-disable-next-line @next/next/no-img-element */}<img src={src} alt="" className="size-full object-cover" /></button>;
  const picked = value?.kind === "stock" ? value.photo : null;
  return (
    <Card className="p-5">
      <h2 className="text-lg font-semibold">{tr("A photo of the problem")}</h2><p className="text-muted">{problem}</p>
      {!found ? <p role="status" className="mt-3 flex items-center gap-2 text-sm text-muted"><Loader2 className="size-4 animate-spin" /> {tr("Looking for photos…")}</p> : (
        <div role="group" aria-label={tr("A photo of the problem")} className="mt-3 grid grid-cols-3 gap-2">
          {own && tile("own", own.url, tr("Your photo"), true, () => onChange(null))}
          {found.map((p, n) => tile(p.id, photoUrl(p, "s"), tr("Photo {n}, by {x} on {source}", { n: n + 1, x: p.author, source: p.source }), picked?.id === p.id, () => onChange(picked?.id === p.id ? null : { kind: "stock", photo: p })))}
          {!found.length && LIBRARY.map((l, n) => tile(l, `/themes/library/${l}.webp`, tr("STORAVID picture {n}", { n: n + 1 }), value?.kind === "own" && value.ref === `lib:${l}`, () => onChange({ kind: "own", ref: `lib:${l}`, url: `/themes/library/${l}.webp` })))}
        </div>
      )}
      <div className="mt-3 grid grid-cols-2 gap-3"><Button type="button" variant="outline" size="lg" onClick={() => input.current?.click()}><ImagePlus /> {tr("My photo")}</Button><Button type="button" variant="outline" size="lg" disabled={!found?.length} onClick={() => setAt(at >= 5 ? 1 : at + 1)}>{tr("See others")}</Button></div>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void upload(f); }} />
      {state && <p role="status" className="mt-2 text-sm text-muted">{tr(state)}</p>}
      {!!found?.length && <p className="mt-2 text-sm text-muted">{tr("Free photos, from")} {[...new Set(found.map((p) => p.source))].map((s, i) => <React.Fragment key={s}>{i > 0 && ", "}<a href={s === "Pexels" ? "https://www.pexels.com" : "https://pixabay.com"} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">{s}</a></React.Fragment>)}.{picked && <> <a href={picked.link} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">{tr("Photo by {x}", { x: picked.author })}</a></>}</p>}
    </Card>
  );
}

/** What the AI wrote, before any of it enters the page. Every sentence can be changed, and nothing is kept without the last button. */
export function Review({ page, proposal, hasDescription, photo, stock, busy, own, onKeep, onLeave }: {
  page: LandingPage; proposal: Proposal; hasDescription: boolean; /** The product's first photo, to check each point on. */ photo: string; stock: boolean; busy: boolean; /** The page already holds words the merchant typed. */ own: boolean;
  onKeep: (next: { blocks: Block[]; credits: Record<string, Credit>; description: string }) => Promise<void>; onLeave: () => void;
}) {
  const tr = useT(), w = wordsOf(page.language, page.voice);
  const [at, setAt] = React.useState(0);
  const [text, setText] = React.useState<Version>(proposal.versions[0]);
  const [editing, setEditing] = React.useState(false);
  const [description, setDescription] = React.useState(proposal.description);
  const [points, setPoints] = React.useState(proposal.points);
  const [answers, setAnswers] = React.useState<string[]>(proposal.ask.map(() => ""));
  const [photos, setPhotos] = React.useState<[Choice, Choice]>([null, null]);
  const [over, setOver] = React.useState(!own);
  const [working, setWorking] = React.useState(false);
  const [error, setError] = React.useState("");
  const set = (patch: Partial<Version>) => setText((t) => ({ ...t, ...patch }));
  const lines: [string, string, number, (v: string) => void][] = [["The question", text.hook, 90, (v) => set({ hook: v })], ["Your answer, in one line", text.reply, 110, (v) => set({ reply: v })], ["Problem 1", text.problems[0], 70, (v) => set({ problems: [v, text.problems[1]] })], ["Solution 1", text.changes[0], 70, (v) => set({ changes: [v, text.changes[1]] })], ["Problem 2", text.problems[1], 70, (v) => set({ problems: [text.problems[0], v] })], ["Solution 2", text.changes[1], 70, (v) => set({ changes: [text.changes[0], v] })], ["The demonstration", text.use, 130, (v) => set({ use: v })]];

  async function keep() {
    setWorking(true); setError("");
    try {
      const credits: Record<string, Credit> = {}, refs: [string, string] = ["", ""];
      for (const i of [0, 1] as const) { const c = photos[i]; if (c?.kind === "own") refs[i] = c.ref; if (c?.kind === "stock") { const kept = await keepPhoto(c.photo, page.id); refs[i] = kept.path; credits[kept.path] = kept.credit; } }
      const now = answersOf(page.blocks!, page.language), told = proposal.ask.flatMap((q, i) => (answers[i].trim() ? [{ q, a: answers[i].trim() }] : []));
      // The merchant's own answers come first: they know.
      const full: Proposal = { ...proposal, points, questions: [...told, ...proposal.questions].slice(0, 4) };
      let next = answersFrom(text, full, now);
      if (!over) next = { hook: now.hook || next.hook, reply: now.reply || next.reply, problems: [now.problems[0] || next.problems[0], now.problems[1] || next.problems[1]], changes: [now.changes[0] || next.changes[0], now.changes[1] || next.changes[1]], use: now.use || next.use, box: now.box, questions: [...now.questions.filter((q) => q.title.trim()), ...next.questions].slice(0, 4) };
      const keepPoints = !over && page.blocks!.some((b) => b.type === "show" && b.items?.some((i) => i.title.trim()));
      await onKeep({ blocks: withProposal(withAnswers(page.blocks!, next, page.language), keepPoints ? { ...full, points: [] } : full, refs), credits: { ...page.credits, ...credits }, description: description.trim() });
    } catch (e) { setError(e instanceof Error ? e.message : "Could not save. Try again."); } finally { setWorking(false); }
  }
  return (
    <div className="space-y-4">
      {own && <Card className="p-4"><label className="flex items-start gap-3 text-sm"><input type="checkbox" checked={over} onChange={(e) => setOver(e.target.checked)} className="mt-0.5 size-4 accent-[var(--color-accent)]" />{tr("Replace the words I wrote. Without this, mine stay and the AI only fills what is empty.")}</label></Card>}
      <Card className="p-5">
        <h2 className="text-lg font-semibold">{tr("The text")}</h2>
        {editing ? <div className="mt-3 space-y-3">{lines.map(([label, value, max, put], i) => <div key={i}><Label htmlFor={`ai-${i}`}>{tr(label)}</Label><Input id={`ai-${i}`} value={value} maxLength={max} onChange={(e) => put(e.target.value)} className="text-base sm:text-base" /></div>)}</div>
          : <div className="mt-3 space-y-3 rounded-field bg-field p-4"><p><strong className="block text-lg font-semibold">{text.hook}</strong>{text.reply}</p>{[0, 1].map((i) => text.problems[i] && text.changes[i] ? <p key={i}><span className="text-muted">{w.today}{page.language === "fr" ? "\u00a0" : ""}: </span>{text.problems[i]}<br /><span className="text-muted">{w.withThis}{page.language === "fr" ? "\u00a0" : ""}: </span>{text.changes[i]}</p> : null)}{text.use && <p>{text.use}</p>}{points.length > 0 && <ul className="list-disc pl-5">{points.map((p, i) => <li key={i}>{[p.title, p.text].filter(Boolean).join(" : ")} <button type="button" onClick={() => setPoints(points.filter((_, n) => n !== i))} className="ml-1 min-h-8 text-sm text-muted underline underline-offset-2">{tr("Remove")}</button></li>)}</ul>}</div>}
        <div className="mt-4 grid grid-cols-2 gap-3"><Button type="button" variant="outline" size="lg" onClick={() => setEditing(!editing)}>{editing ? tr("Done") : tr("Edit")}</Button><Button type="button" variant="outline" size="lg" disabled={proposal.versions.length < 2} onClick={() => { const n = (at + 1) % proposal.versions.length; setAt(n); setText(proposal.versions[n]); }}>{tr("Another text")}</Button></div>
      </Card>
      {points.length > 0 && photo && <Card className="p-5"><h2 className="text-lg font-semibold">{tr("The points on the photo")}</h2><div className="mt-3"><PlacePoints items={points} src={photo} onChange={(next) => setPoints(next as typeof points)} /></div></Card>}
      {!hasDescription && proposal.description && <Card className="border-accent p-5"><h2 className="flex flex-wrap items-center gap-2 text-lg font-semibold">{tr("Description")} <span className="rounded-full bg-accent-soft px-2.5 py-0.5 text-sm font-medium text-accent-ink">{tr("To check")}</span></h2><p className="mt-1 text-sm text-muted">{tr("Your product has none. Read this one, correct it, or empty it.")}</p><Textarea aria-label={tr("Description")} value={description} maxLength={300} onChange={(e) => setDescription(e.target.value)} className="mt-3 text-base sm:text-base" /></Card>}
      {proposal.ask.length > 0 && <Card className="px-5"><details><summary className="flex min-h-15 cursor-pointer list-none items-center justify-between gap-3 [&::-webkit-details-marker]:hidden"><h2 className="min-w-0 truncate text-lg font-semibold">{proposal.ask.length === 1 ? tr("1 question, optional") : tr("{n} questions, optional", { n: proposal.ask.length })}</h2><ChevronDown aria-hidden className="size-5 shrink-0" /></summary><p className="text-sm text-muted">{tr("The AI does not know. And you?")} {tr("Leave it empty: that question is not shown.")}</p><div className="mt-3 space-y-3">{proposal.ask.map((q, i) => <div key={q}><Label htmlFor={`ask-${i}`}>{q}</Label><Input id={`ask-${i}`} value={answers[i]} maxLength={300} onChange={(e) => setAnswers(answers.map((a, n) => (n === i ? e.target.value : a)))} className="text-base sm:text-base" /></div>)}</div><div className="h-5" /></details></Card>}
      {([0, 1] as const).map((i) => text.problems[i] ? <ProblemPhoto key={i} problem={text.problems[i]} query={proposal.searches[i]} pageId={page.id} stock={stock} value={photos[i]} onChange={(c) => setPhotos((now) => (i ? [now[0], c] : [c, now[1]]))} /> : null)}
      {error && <p role="alert" className="rounded-field bg-danger-soft p-3 text-sm text-danger">{tr(error)}</p>}
      <Button type="button" size="lg" className="h-14 w-full text-base" disabled={busy || working} onClick={() => void keep()}>{working && <Loader2 className="animate-spin" />}{tr("Keep and continue")}</Button>
      <button type="button" disabled={busy || working} onClick={onLeave} className="min-h-11 w-full text-sm text-muted underline underline-offset-4">{tr("Leave it, I will write myself")}</button>
    </div>
  );
}
