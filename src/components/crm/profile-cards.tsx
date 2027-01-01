"use client";

import * as React from "react";
import Link from "next/link";
import { CalendarClock, Check, ChevronRight, Pencil, Plus, Trash2, X } from "lucide-react";
import { StatusBadge } from "@/components/shared/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { FormField } from "@/components/ui/form-field";
import { Input, Textarea } from "@/components/ui/input";
import type { Order } from "@/lib/commerce/types";
import { parseTags } from "@/lib/crm/summary";
import type { CrmCustomer, CustomerNote, NoteKind } from "@/lib/crm/types";
import { cn } from "@/lib/utils";
import { today, useCrm } from "./use-crm";
import { orderItems } from "@/lib/i18n/order-items";
import { useT } from "@/lib/i18n/use-t";

/** Saves something and returns true when it worked; problems are shown by the page. */
export type Save = (action: () => Promise<void>, done: string) => Promise<boolean>;

const title = "text-base font-semibold";
const chip = "min-h-11 rounded-full border px-3.5 text-sm font-medium";

export function FollowUpCard({ customer: c, busy, onPlan, onDone }: { customer: CrmCustomer; busy: boolean; onPlan: (on: string, note: string) => Promise<boolean>; onDone: () => void }) {
  const { t, date } = useCrm();
  const [open, setOpen] = React.useState(false);
  const [on, setOn] = React.useState("");
  const [note, setNote] = React.useState("");
  const [missing, setMissing] = React.useState(false);
  const close = React.useCallback(() => setOpen(false), []);
  const due = !!c.followUpOn && c.followUpOn <= today();
  const start = () => { setOn(c.followUpOn ?? ""); setNote(c.followUpNote); setMissing(false); setOpen(true); };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!on) return setMissing(true);
    if (await onPlan(on, note.trim())) setOpen(false);
  }

  return (
    <Card className={cn("p-5", due && "border-accent")}>
      <div className="flex items-center justify-between gap-2"><h2 className={title}>{t.followUp.title}</h2>{due && <Badge tone="accent">{t.followUp.due}</Badge>}</div>
      {c.followUpOn ? (
        <>
          <p className="mt-3 flex items-center gap-2 font-medium"><CalendarClock className="size-4 shrink-0 text-accent-ink" />{date(c.followUpOn)}</p>
          {c.followUpNote && <p className="mt-1 break-words text-sm text-muted">{c.followUpNote}</p>}
          <div className="mt-4 grid grid-cols-2 gap-2"><Button type="button" variant="outline" className="h-11 px-2" disabled={busy} onClick={start}><Pencil /> {t.followUp.edit}</Button><Button type="button" className="h-11 whitespace-normal px-2 leading-tight" disabled={busy} onClick={onDone}><Check /> {t.followUp.done}</Button></div>
        </>
      ) : (
        <><p className="mt-2 text-sm text-muted">{t.followUp.none}</p><Button type="button" variant="outline" className="mt-4 h-11 w-full" disabled={busy} onClick={start}><Plus /> {t.followUp.create}</Button></>
      )}
      <Dialog sheet open={open} title={c.followUpOn ? t.followUp.title : t.followUp.create} onClose={close} closeLabel={t.form.close}>
        <form onSubmit={(e) => void submit(e)} className="space-y-4" noValidate>
          <div className="flex flex-wrap gap-2">
            {([[1, t.followUp.tomorrow], [3, t.followUp.days], [7, t.followUp.week]] as const).map(([days, label]) => <button key={days} type="button" aria-pressed={on === today(days)} onClick={() => { setOn(today(days)); setMissing(false); }} className={cn(chip, on === today(days) ? "border-accent bg-accent text-on-accent" : "border-line")}>{label}</button>)}
          </div>
          <FormField id="follow-on" label={t.followUp.date} required error={missing ? t.followUp.pickDate : undefined}><Input id="follow-on" type="date" value={on} aria-invalid={missing || undefined} onChange={(e) => { setOn(e.target.value); setMissing(false); }} /></FormField>
          <FormField id="follow-note" label={t.followUp.about}><Input id="follow-note" maxLength={200} value={note} placeholder={t.followUp.aboutHint} onChange={(e) => setNote(e.target.value)} /></FormField>
          <Button type="submit" size="lg" className="h-12 w-full" disabled={busy}>{busy ? t.form.saving : t.form.save}</Button>
        </form>
      </Dialog>
    </Card>
  );
}

export function TagsCard({ customer: c, groups, suggestions, busy, onTags }: { customer: CrmCustomer; groups: string[]; suggestions: string[]; busy: boolean; onTags: (tags: string[]) => Promise<boolean> }) {
  const { t } = useCrm();
  const [text, setText] = React.useState("");
  const full = c.tags.length >= 12;
  const offered = [...new Set(["VIP", ...suggestions])].filter((s) => !c.tags.some((x) => x.toLowerCase() === s.toLowerCase())).slice(0, 6);
  const add = async (tag: string) => { if (await onTags(parseTags([...c.tags, tag].join(",")))) setText(""); };
  return (
    <Card className="p-5">
      <h2 className={title}>{t.tagsTitle}</h2>
      {c.tags.length === 0 ? <p className="mt-2 text-sm text-muted">{t.noTags}</p> : (
        <ul className="mt-3 flex flex-wrap gap-2">
          {c.tags.map((tag) => (
            <li key={tag} className="flex max-w-full items-center rounded-field bg-cream pl-3 text-sm font-medium">
              <span className="truncate">{tag}</span>
              <button type="button" aria-label={t.removeTag(tag)} disabled={busy} onClick={() => void onTags(c.tags.filter((x) => x !== tag))} className="grid size-9 shrink-0 place-items-center rounded-field text-muted hover:text-ink pointer-coarse:size-11"><X className="size-4" /></button>
            </li>
          ))}
        </ul>
      )}
      {full ? <p className="mt-3 text-xs text-muted">{t.tagLimit}</p> : (
        <>
          <form onSubmit={(e) => { e.preventDefault(); if (text.trim()) void add(text); }} className="mt-4 flex gap-2">
            <Input value={text} maxLength={30} onChange={(e) => setText(e.target.value)} placeholder={t.addTag} aria-label={t.addTag} className="h-11 min-w-0" />
            <Button type="submit" variant="outline" className="h-11 shrink-0" disabled={busy || !text.trim()}><Plus /> {t.addTagButton}</Button>
          </form>
          {offered.length > 0 && <div className="mt-3 flex flex-wrap gap-2">{offered.map((s) => <button key={s} type="button" aria-label={t.suggest(s)} disabled={busy} onClick={() => void add(s)} className="inline-flex min-h-9 max-w-full items-center gap-1 rounded-field border border-dashed border-muted/60 px-3 text-sm text-muted hover:border-field-line hover:text-ink pointer-coarse:min-h-11"><Plus className="size-3.5 shrink-0" /><span className="truncate">{s}</span></button>)}</div>}
        </>
      )}
      {groups.length > 0 && <><h3 className="mt-5 text-xs text-muted">{t.groups}</h3><p className="mt-2 flex flex-wrap gap-1.5">{groups.map((g) => <Badge key={g} tone="neutral">{g}</Badge>)}</p></>}
    </Card>
  );
}

export function HistoryCard({ notes, busy, onAdd, onDelete }: { notes: CustomerNote[]; busy: boolean; onAdd: (kind: NoteKind, body: string) => Promise<boolean>; onDelete: (note: CustomerNote) => void }) {
  const { t, date } = useCrm();
  const [kind, setKind] = React.useState<NoteKind>("note");
  const [text, setText] = React.useState("");
  const [only, setOnly] = React.useState(false);
  const shown = only ? notes.filter((n) => n.kind === "follow_up") : notes;
  return (
    <Card className="p-5">
      <h2 className={title}>{t.history.title}</h2>
      <form onSubmit={async (e) => { e.preventDefault(); if (text.trim() && await onAdd(kind, text)) setText(""); }} className="mt-4 space-y-3">
        <div role="group" aria-label={t.history.kind} className="grid grid-cols-3 gap-2">
          {(["note", "call", "message"] as const).map((k) => <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)} className={cn(chip, "px-1", kind === k ? "border-accent bg-accent text-on-accent" : "border-line")}>{t.history.kinds[k]}</button>)}
        </div>
        <Textarea value={text} maxLength={1000} rows={3} onChange={(e) => setText(e.target.value)} placeholder={t.history.placeholder} aria-label={t.history.placeholder} />
        <Button type="submit" className="h-11 w-full sm:w-auto" disabled={busy || !text.trim()}>{t.history.add}</Button>
      </form>
      {notes.length > 0 && (
        <div className="mt-5 flex gap-2">
          {([[false, t.history.all], [true, t.history.followUps]] as const).map(([value, label]) => <button key={label} type="button" aria-pressed={only === value} onClick={() => setOnly(value)} className={cn("min-h-9 rounded-full px-3 text-sm font-medium pointer-coarse:min-h-11", only === value ? "bg-accent text-on-accent" : "text-muted hover:text-ink")}>{label}</button>)}
        </div>
      )}
      {shown.length === 0 ? <p className="mt-4 text-sm text-muted">{only ? t.history.noFollowUps : t.history.none}</p> : (
        <ul className="mt-2 divide-y divide-line">
          {shown.map((n) => (
            <li key={n.id} className="flex items-start gap-2 py-3 text-sm">
              <div className="min-w-0 flex-1"><p className="text-xs text-muted">{t.history.kinds[n.kind]} · {date(n.createdAt)}</p><p className="mt-1 whitespace-pre-line break-words">{n.body}</p></div>
              <Button type="button" variant="ghost" size="sm" aria-label={t.history.remove} disabled={busy} onClick={() => onDelete(n)}><Trash2 /></Button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

const FIELDS = ["name", "email", "city", "address"] as const;

export function DetailsCard({ customer: c, busy, onSave }: { customer: CrmCustomer; busy: boolean; onSave: (patch: Pick<CrmCustomer, (typeof FIELDS)[number]>) => Promise<boolean> }) {
  const { t } = useCrm();
  const [form, setForm] = React.useState<Pick<CrmCustomer, (typeof FIELDS)[number]> | null>(null);
  const [missing, setMissing] = React.useState(false);
  const close = React.useCallback(() => setForm(null), []);
  const max = { name: 120, email: 200, city: 80, address: 300 };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!form) return;
    if (!form.name.trim()) return setMissing(true);
    if (await onSave({ name: form.name.trim(), email: form.email.trim(), city: form.city.trim(), address: form.address.trim() })) setForm(null);
  }

  return (
    <Card className="p-5">
      <div className="flex items-center justify-between gap-2"><h2 className={title}>{t.details.title}</h2><Button type="button" variant="outline" size="sm" onClick={() => { setMissing(false); setForm({ name: c.name, email: c.email, city: c.city, address: c.address }); }}><Pencil /> {t.details.edit}</Button></div>
      <dl className="mt-3 divide-y divide-line text-sm">
        {([[t.details.phone, c.phone], [t.form.email, c.email], [t.form.city, c.city], [t.form.address, c.address]] as const).map(([label, value]) => <div key={label} className="flex justify-between gap-4 py-2.5"><dt className="shrink-0 text-muted">{label}</dt><dd className={cn("min-w-0 break-words text-right", !value && "text-muted")}>{value || t.details.none}</dd></div>)}
      </dl>
      <Dialog sheet open={form !== null} title={t.details.editTitle} onClose={close} closeLabel={t.form.close}>
        {form && (
          <form onSubmit={(e) => void submit(e)} className="grid gap-4 sm:grid-cols-2" noValidate>
            {FIELDS.map((key) => (
              <FormField key={key} id={`edit-${key}`} label={t.form[key]} required={key === "name"} error={key === "name" && missing ? t.details.enterName : undefined}>
                <Input id={`edit-${key}`} type={key === "email" ? "email" : "text"} maxLength={max[key]} value={form[key]} onChange={(e) => { setForm({ ...form, [key]: e.target.value }); setMissing(false); }} />
              </FormField>
            ))}
            <p className="text-xs text-muted sm:col-span-2">{t.details.phoneFixed}</p>
            <div className="grid grid-cols-2 gap-2 sm:col-span-2 sm:flex sm:justify-end"><Button type="button" variant="outline" className="max-sm:h-12" onClick={close}>{t.form.cancel}</Button><Button type="submit" className="max-sm:h-12" disabled={busy}>{busy ? t.form.saving : t.form.save}</Button></div>
          </form>
        )}
      </Dialog>
    </Card>
  );
}

/** Every order from every channel, newest first. Each opens in Orders. */
export function OrdersCard({ orders }: { orders: Order[] }) {
  const { t, date, money } = useCrm();
  const tr = useT();
  const from = (o: Order) => t.orderHistory.from[o.channel === "store" ? "store" : o.source === "checkout" ? "landing" : "manual"];
  const body = (o: Order) => (
    <>
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 font-medium">{orderItems(tr, o.productName ?? "") || o.reference || t.orderHistory.order}</span>
        <span className="mt-0.5 block text-muted">{[o.productName && o.reference, t.orderHistory.items(o.items)].filter(Boolean).join(" · ")}</span>
        <span className="mt-0.5 block text-muted">{date(o.orderedOn)} · {from(o)}</span>
      </span>
      <span className="shrink-0 text-right"><span className="mb-1 block font-semibold tabular-nums">{money([o])}</span><StatusBadge status={o.status} label={t.orderStatus[o.status]} /></span>
    </>
  );
  return (
    <Card className="overflow-hidden">
      <h2 className={cn(title, "px-5 pt-5")}>{t.orderHistory.title}{orders.length > 0 && <span className="font-normal text-muted"> ({orders.length})</span>}</h2>
      {orders.length === 0 ? <p className="px-5 pb-5 pt-2 text-sm text-muted">{t.orderHistory.none}</p> : (
        <ul className="mt-2 divide-y divide-line text-sm">
          {orders.map((o) => (
            <li key={o.id}>
              {o.reference
                ? <Link href={`/orders?order=${encodeURIComponent(o.reference)}`} aria-label={t.orderHistory.open(o.reference)} className="flex items-start gap-3 px-5 py-3.5 hover:bg-cream/50 active:bg-cream">{body(o)}<ChevronRight className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden /></Link>
                : <div className="flex items-start gap-3 px-5 py-3.5">{body(o)}</div>}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
