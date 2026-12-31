"use client";

import * as React from "react";
import Link from "next/link";
import { AlertTriangle, ArrowLeft, MessageCircle, Phone, Trash2, UserX } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { addNote, deleteNote, getCrmCustomer, listCrmOrders, listNotes, updateCustomer } from "@/lib/crm/repository";
import { ordersByPhone, parseTags, phoneKey, statsFor, whatsappLink, type CustomerStats } from "@/lib/crm/summary";
import type { CrmCustomer, CustomerNote, NoteKind } from "@/lib/crm/types";
import { formatCurrency, formatDate } from "@/lib/utils";

const KIND_LABELS: Record<NoteKind, string> = { note: "Note", call: "Phone call", message: "Message", follow_up: "Follow-up done" };

export function CustomerProfile({ id }: { id: string }) {
  const [data, setData] = React.useState<{ customer: CrmCustomer | null; stats: CustomerStats } | null>(null);
  const [notes, setNotes] = React.useState<CustomerNote[]>([]);
  const [tagText, setTagText] = React.useState("");
  const [note, setNote] = React.useState("");
  const [kind, setKind] = React.useState<NoteKind>("note");
  const [message, setMessage] = React.useState<{ text: string; bad?: boolean } | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  const load = React.useCallback(async () => {
    try {
      setError(null);
      const [customer, orders] = await Promise.all([getCrmCustomer(id), listCrmOrders()]);
      setData({ customer, stats: statsFor(customer ? ordersByPhone(orders).get(phoneKey(customer.phone)) ?? [] : []) });
      if (!customer) return;
      setTagText(customer.tags.join(", "));
      setNotes(await listNotes(id));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load this customer.");
    }
  }, [id]);
  React.useEffect(() => { void load(); }, [load]);

  async function run(action: () => Promise<void>, done: string) {
    setBusy(true);
    setMessage(null);
    try {
      await action();
      setMessage({ text: done });
    } catch (e) {
      setMessage({ text: e instanceof Error ? e.message : "That did not work.", bad: true });
    } finally { setBusy(false); }
  }

  const back = <Button asChild variant="ghost" size="sm" className="mb-2 -ml-2"><Link href="/customers"><ArrowLeft /> All customers</Link></Button>;
  if (error) return <>{back}<Card><EmptyState icon={AlertTriangle} title="Could not load this customer" description={error}><Button variant="outline" onClick={() => void load()}>Try again</Button></EmptyState></Card></>;
  if (!data) return <>{back}<Skeleton className="h-64" /></>;
  if (!data.customer) return <>{back}<Card><EmptyState icon={UserX} title="Customer not found" description="They may have been deleted." /></Card></>;

  const c = data.customer;
  const { stats } = data;
  const chat = whatsappLink(c.phone);
  const set = (patch: Partial<CrmCustomer>) => setData({ stats, customer: { ...c, ...patch } });

  const save = (event: React.FormEvent) => {
    event.preventDefault();
    if (!c.name.trim()) return setMessage({ text: "Enter a name.", bad: true });
    void run(async () => {
      const tags = parseTags(tagText);
      await updateCustomer({ ...c, name: c.name.trim(), tags });
      set({ name: c.name.trim(), tags });
      setTagText(tags.join(", "));
    }, "Saved.");
  };

  const record = (event: React.FormEvent) => {
    event.preventDefault();
    if (!note.trim()) return;
    void run(async () => {
      await addNote(c.id, kind, note);
      setNote("");
      setNotes(await listNotes(c.id));
    }, "Added to the history.");
  };

  /** Keeps a trace of the reminder before clearing it. */
  const followUpDone = () => void run(async () => {
    await addNote(c.id, "follow_up", c.followUpNote || "Followed up");
    await updateCustomer({ ...c, followUpOn: null, followUpNote: "" });
    set({ followUpOn: null, followUpNote: "" });
    setNotes(await listNotes(c.id));
  }, "Follow-up closed.");

  const input = (key: "name" | "email" | "city" | "address", label: string, max: number) => (
    <FormField id={key} label={label}>
      <Input id={key} maxLength={max} value={c[key]} onChange={(e) => set({ [key]: e.target.value })} />
    </FormField>
  );

  return (
    <>
      {back}
      <PageHeader title={c.name} description={`${c.phone} · customer since ${formatDate(c.createdAt)}`} />
      <div className="mb-4 flex flex-wrap gap-2">
        <Button asChild><a href={`tel:${c.phone.replace(/[^+\d]/g, "")}`}><Phone /> Call</a></Button>
        {chat
          ? <Button asChild variant="outline"><a href={chat} target="_blank" rel="noopener noreferrer"><MessageCircle /> WhatsApp</a></Button>
          : <p className="self-center text-xs text-muted">WhatsApp needs a number that starts with the country code, such as +221.</p>}
      </div>
      {message && <p role={message.bad ? "alert" : "status"} className={message.bad ? "mb-4 text-sm text-accent-ink" : "mb-4 text-sm text-muted"}>{message.text}</p>}

      <dl className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {([["Orders", stats.orders.length], ["Delivered", stats.delivered], ["Cancelled / returned", `${stats.cancelled} / ${stats.failed}`],
          ["Paid in total", stats.paid.map((p) => formatCurrency(p.total, p.currency)).join(" · ") || "—"]] as const).map(([label, value]) => (
          <Card key={label} className="p-4"><dt className="text-xs text-muted">{label}</dt><dd className="mt-1 text-lg font-semibold break-words">{value}</dd></Card>
        ))}
      </dl>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <h2 className="mb-4 text-base font-semibold">Details and follow-up</h2>
          <form onSubmit={save} className="grid gap-4 sm:grid-cols-2" noValidate>
            {input("name", "Name", 120)}
            {input("email", "Email", 200)}
            {input("city", "City", 80)}
            {input("address", "Address", 300)}
            <FormField id="tags" label="Tags, separated by commas" className="sm:col-span-2">
              <Input id="tags" maxLength={400} value={tagText} onChange={(e) => setTagText(e.target.value)} />
            </FormField>
            <FormField id="followUpOn" label="Follow up on">
              <Input id="followUpOn" type="date" value={c.followUpOn ?? ""} onChange={(e) => set({ followUpOn: e.target.value || null })} />
            </FormField>
            <FormField id="followUpNote" label="About">
              <Input id="followUpNote" maxLength={200} value={c.followUpNote} onChange={(e) => set({ followUpNote: e.target.value })} />
            </FormField>
            <div className="flex flex-wrap justify-end gap-2 sm:col-span-2">
              {c.followUpOn && <Button type="button" variant="outline" disabled={busy} onClick={followUpDone}>Mark follow-up done</Button>}
              <Button type="submit" disabled={busy}>Save</Button>
            </div>
          </form>
        </Card>

        <Card className="p-5">
          <h2 className="mb-4 text-base font-semibold">Contact history</h2>
          <form onSubmit={record} className="flex flex-col gap-2 sm:flex-row">
            <select value={kind} onChange={(e) => setKind(e.target.value as NoteKind)} aria-label="Kind of contact" className="h-11 rounded-lg border border-line bg-white px-3 text-sm sm:h-10">
              {(["note", "call", "message"] as const).map((k) => <option key={k} value={k}>{KIND_LABELS[k]}</option>)}
            </select>
            <Input value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} placeholder="What happened?" aria-label="Note" />
            <Button type="submit" disabled={busy || !note.trim()}>Add</Button>
          </form>
          {notes.length === 0 ? <p className="mt-4 text-sm text-muted">Nothing recorded yet.</p> : (
            <ul className="mt-4 divide-y divide-line">
              {notes.map((n) => (
                <li key={n.id} className="flex items-start gap-3 py-3 text-sm">
                  <div className="min-w-0 flex-1">
                    <p className="text-xs text-muted">{KIND_LABELS[n.kind]} · {formatDate(n.createdAt)}</p>
                    <p className="break-words whitespace-pre-wrap">{n.body}</p>
                  </div>
                  <Button variant="ghost" size="sm" disabled={busy} aria-label="Delete this note" onClick={() => void run(async () => { await deleteNote(n.id); setNotes(await listNotes(c.id)); }, "Note deleted.")}><Trash2 /></Button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card className="mt-4 p-5">
        <h2 className="mb-2 text-base font-semibold">Order history</h2>
        {stats.orders.length === 0 ? <p className="text-sm text-muted">No order yet.</p> : (
          <ul className="divide-y divide-line">
            {stats.orders.map((o) => (
              <li key={o.id}>
                <Link href={`/orders?order=${encodeURIComponent(o.reference)}`} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3 text-sm hover:bg-cream/40">
                  <span><span className="font-medium">{o.reference || "Order"}</span> <span className="text-muted">{o.productName} · {formatDate(o.orderedOn)}</span></span>
                  <span><span className="mr-3 text-muted capitalize">{o.status}</span><span className="font-medium">{formatCurrency(o.total, o.currency)}</span></span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
