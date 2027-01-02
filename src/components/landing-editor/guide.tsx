"use client";

import * as React from "react";
import { useT } from "@/lib/i18n/use-t";
import { useLanguage } from "@/lib/language";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/input";
import type { Answers } from "@/lib/landing/blocks";
import { EXAMPLES, KINDS, type Kind } from "@/lib/landing/words";
import { cn } from "@/lib/utils";

const text = (value: string, set: (v: string) => void, example: string, label: string, max = 70) => ({ value, set, example, label, max });

/** A conversation, one question a screen. The merchant's words are kept as they are; the grey sentences are only examples. */
export function Guide({ open, start, onClose, onDone }: { open: boolean; start: Answers; onClose: () => void; onDone: (a: Answers) => void }) {
  const tr = useT(), language = useLanguage();
  const [a, setA] = React.useState(start);
  const [kind, setKind] = React.useState<Kind>("gadget");
  const [at, setAt] = React.useState(0);
  React.useEffect(() => { if (open) { setA(start); setAt(0); } }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const ex = EXAMPLES[language][kind];
  const two = (key: "problems" | "changes", i: 0 | 1) => (v: string) => setA((x) => ({ ...x, [key]: i ? [x[key][0], v] : [v, x[key][1]] }));
  const steps = [
    { q: "What does the customer say before having this product?", fields: [text(a.hook, (v) => setA((x) => ({ ...x, hook: v })), ex.hook, "A question they already ask themselves", 90), text(a.reply, (v) => setA((x) => ({ ...x, reply: v })), "", "Your answer, in one sentence (optional)", 110)] },
    { q: "What annoys them today?", fields: [text(a.problems[0], two("problems", 0), ex.problem[0], "First annoyance"), text(a.problems[1], two("problems", 1), ex.problem[1], "Second annoyance")] },
    { q: "What does the product change?", fields: [text(a.changes[0], two("changes", 0), ex.change[0], a.problems[0] || "First annoyance"), text(a.changes[1], two("changes", 1), ex.change[1], a.problems[1] || "Second annoyance")] },
    { q: "How do they use it?", fields: [text(a.use, (v) => setA((x) => ({ ...x, use: v })), ex.use, "In one sentence", 130)] },
    { q: "What do they ask you on the phone?", fields: a.questions.slice(0, 2).flatMap((item, i) => { const put = (patch: object) => setA((x) => ({ ...x, questions: x.questions.map((y, n) => (n === i ? { ...y, ...patch } : y)) })); return [text(item.title, (v) => put({ title: v }), i ? "" : ex.ask, "Their question", 120), text(item.text, (v) => put({ text: v }), "", "Your real answer", 600)]; }) },
    { q: "What is in the parcel?", fields: [text(a.box, (v) => setA((x) => ({ ...x, box: v })), ex.box, "Everything they receive", 400)] },
  ];
  const step = steps[at], last = at === steps.length - 1;
  return (
    <Dialog open={open} sheet title={tr("Question {a} of {b}", { a: at + 1, b: steps.length })} onClose={onClose}>
      {at === 0 && <div role="radiogroup" aria-label={tr("Kind of product")} className="mb-5 flex flex-wrap gap-2">{KINDS.map((k) => <button key={k.id} type="button" role="radio" aria-checked={kind === k.id} onClick={() => setKind(k.id)} className={cn("min-h-11 rounded-full border px-4 text-sm", kind === k.id ? "border-accent bg-accent text-on-accent" : "border-line")}>{tr(k.label)}</button>)}</div>}
      <h3 className="text-xl font-semibold text-balance">{tr(step.q)}</h3>
      <div className="mt-4 space-y-4">{step.fields.map((f, i) => <div key={`${at}-${i}`}><label htmlFor={`guide-${at}-${i}`} className="mb-1.5 block text-sm font-medium">{tr(f.label)}</label><Textarea id={`guide-${at}-${i}`} value={f.value} maxLength={f.max} placeholder={f.example ? `${tr("Example:")} ${f.example}` : undefined} className="min-h-16 text-base sm:text-base" onChange={(e) => f.set(e.target.value)} /></div>)}</div>
      <p className="mt-4 text-sm text-muted">{tr("You can dictate with your phone’s microphone. Leave it empty if you don’t know: that part stays hidden.")}</p>
      <div className="mt-5 flex justify-between gap-3"><Button type="button" variant="outline" disabled={at === 0} onClick={() => setAt(at - 1)}>{tr("Back")}</Button><Button type="button" onClick={() => (last ? onDone(a) : setAt(at + 1))}>{last ? tr("Write my page") : tr("Next question")}</Button></div>
    </Dialog>
  );
}
