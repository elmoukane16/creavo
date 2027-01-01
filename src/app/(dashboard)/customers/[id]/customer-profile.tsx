"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, ArrowLeft, Phone, Trash2, UserX } from "lucide-react";
import { StatusPill } from "@/components/crm/customer-card";
import { LanguageToggle } from "@/components/crm/language-toggle";
import { DetailsCard, FollowUpCard, HistoryCard, OrdersCard, TagsCard, type Save } from "@/components/crm/profile-cards";
import { today, useCrm } from "@/components/crm/use-crm";
import { WhatsAppButton } from "@/components/crm/whatsapp-button";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { crmError } from "@/lib/crm/labels";
import { telLink } from "@/lib/crm/phone";
import { addNote, deleteNote, getCrmCustomer, listCrmCustomers, listCrmOrders, listNotes, updateCustomer } from "@/lib/crm/repository";
import { inSegment, ordersByPhone, phoneKey, SEGMENTS, statsFor, type CustomerStats } from "@/lib/crm/summary";
import type { CrmCustomer, CustomerNote } from "@/lib/crm/types";
import { deleteCustomer } from "@/lib/storefront/repository";
import { cn } from "@/lib/utils";

export function CustomerProfile({ id }: { id: string }) {
  const { t, language, date, money } = useCrm();
  const router = useRouter();
  const [data, setData] = React.useState<{ customer: CrmCustomer | null; stats: CustomerStats } | null>(null);
  const [notes, setNotes] = React.useState<CustomerNote[]>([]);
  const [suggestions, setSuggestions] = React.useState<string[]>([]);
  const [message, setMessage] = React.useState<{ text: string; bad?: boolean } | null>(null);
  const [error, setError] = React.useState<unknown>(null);
  const [busy, setBusy] = React.useState(false);
  const [removing, setRemoving] = React.useState<CustomerNote | "customer" | null>(null);
  const [removeError, setRemoveError] = React.useState<string | null>(null);
  const lock = React.useRef(false);
  const stopRemoving = React.useCallback(() => setRemoving(null), []);

  const load = React.useCallback(async () => {
    try {
      setError(null);
      const [customer, orders] = await Promise.all([getCrmCustomer(id), listCrmOrders()]);
      setData({ customer, stats: statsFor(customer ? ordersByPhone(orders).get(phoneKey(customer.phone)) ?? [] : []) });
      if (!customer) return;
      setNotes(await listNotes(id));
      // Tags used on other customers are offered as one-tap choices. Nothing is lost if they cannot be read.
      listCrmCustomers().then((all) => {
        const uses = new Map<string, number>();
        for (const tag of all.flatMap((c) => c.tags)) uses.set(tag, (uses.get(tag) ?? 0) + 1);
        setSuggestions([...uses].sort((a, b) => b[1] - a[1]).map(([tag]) => tag));
      }, () => {});
    } catch (e) {
      setError(e);
    }
  }, [id]);
  React.useEffect(() => { void load(); }, [load]);
  // A result stays long enough to read, then gives the space back. Problems stay.
  React.useEffect(() => {
    if (!message || message.bad) return;
    const timer = setTimeout(() => setMessage(null), 4000);
    return () => clearTimeout(timer);
  }, [message]);

  /** One change at a time: a second tap while the first is being saved does nothing. */
  const run: Save = async (action, done) => {
    if (lock.current) return false;
    lock.current = true;
    setBusy(true);
    setMessage(null);
    try {
      await action();
      setMessage({ text: done });
      return true;
    } catch (e) {
      setMessage({ text: crmError(e, language), bad: true });
      return false;
    } finally { lock.current = false; setBusy(false); }
  };

  const back = (
    <div className="mb-2 flex items-center justify-between gap-2">
      <Button asChild variant="ghost" size="sm" className="-ml-2"><Link href="/customers"><ArrowLeft /> {t.back}</Link></Button>
      <LanguageToggle />
    </div>
  );
  if (error) return <div lang={language}>{back}<Card><EmptyState icon={AlertTriangle} title={t.profileFailed} description={crmError(error, language)}><Button variant="outline" onClick={() => void load()}>{t.retry}</Button></EmptyState></Card></div>;
  if (!data) return <div lang={language}>{back}<div role="status" data-skeleton aria-label={t.loading} className="space-y-3"><Skeleton className="h-16" /><Skeleton className="h-12" /><Skeleton className="h-40" /><Skeleton className="h-40" /></div></div>;
  if (!data.customer) return <div lang={language}>{back}<Card><EmptyState icon={UserX} title={t.notFound} description={t.notFoundText} /></Card></div>;

  const c = data.customer;
  const { stats } = data;
  const update = (patch: Partial<CrmCustomer>, done: string, first?: () => Promise<void>) => run(async () => {
    await first?.();
    await updateCustomer({ ...c, ...patch });
    setData({ stats, customer: { ...c, ...patch } });
  }, done);
  const groups = SEGMENTS.filter((s) => s.id !== "all" && inSegment({ customer: c, stats }, s.id, today())).map((s) => t.segments[s.id]);

  const followUpDone = () => void update({ followUpOn: null, followUpNote: "" }, t.followUp.closed, () => addNote(c.id, "follow_up", c.followUpNote || t.followUp.doneNote))
    .then(() => listNotes(c.id)).then(setNotes, () => {});

  async function confirmRemove() {
    if (!removing || lock.current) return;
    lock.current = true;
    setBusy(true);
    setRemoveError(null);
    try {
      if (removing === "customer") { await deleteCustomer(c.id); router.replace("/customers"); return; }
      await deleteNote(removing.id);
      setNotes((list) => list.filter((n) => n.id !== removing.id));
      setRemoving(null);
    } catch (e) {
      setRemoveError(crmError(e, language));
    } finally { lock.current = false; setBusy(false); }
  }

  const figures = [[t.stats.orders, stats.orders.length], [t.stats.paid, money(stats.paid) || "—"], [t.stats.ordered, money(stats.ordered) || "—"],
    [t.stats.delivered, stats.delivered], [t.stats.lost, `${stats.cancelled} / ${stats.failed}`], [t.stats.last, stats.lastOrderOn ? date(stats.lastOrderOn) : "—"]] as const;

  return (
    <div lang={language}>
      {back}
      <header className="mb-4">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5"><h1 className="min-w-0 break-words text-3xl font-semibold leading-tight tracking-[-0.035em] sm:text-4xl">{c.name}</h1><StatusPill stats={stats} /></div>
        <p className="mt-1 text-sm text-muted">{c.phone} · {t.since(date(c.createdAt))}</p>
      </header>
      <div className="mb-4 grid grid-cols-2 gap-2 sm:flex">
        <Button asChild className="h-12 sm:h-10"><a href={telLink(c.phone)}><Phone /> {t.call}</a></Button>
        <WhatsAppButton phone={c.phone} className="h-12 sm:h-10" />
      </div>
      {/* Stays in sight on phones, wherever in the page the change was made. */}
      <div className="sticky top-18 z-20">
        {message && <p role={message.bad ? "alert" : "status"} className={cn("mb-4 rounded-field px-4 py-3 text-sm font-medium shadow-sm", message.bad ? "bg-danger-soft text-danger" : "bg-ink text-paper")}>{message.text}</p>}
      </div>

      <dl className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        {figures.map(([label, value]) => <Card key={label} className="p-4"><dt className="text-xs text-muted">{label}</dt><dd className="mt-1 break-words text-lg font-semibold tabular-nums">{value}</dd></Card>)}
      </dl>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <div className="space-y-4">
          <FollowUpCard customer={c} busy={busy} onPlan={(followUpOn, followUpNote) => update({ followUpOn, followUpNote }, t.followUp.planned)} onDone={followUpDone} />
          <OrdersCard orders={stats.orders} />
        </div>
        <div className="space-y-4">
          <HistoryCard
            notes={notes} busy={busy} onDelete={(n) => { setRemoveError(null); setRemoving(n); }}
            onAdd={(kind, body) => run(async () => { await addNote(c.id, kind, body); setNotes(await listNotes(c.id)); }, t.history.added)}
          />
          <TagsCard customer={c} groups={groups} suggestions={suggestions} busy={busy} onTags={(tags) => update({ tags }, t.details.saved)} />
          <DetailsCard customer={c} busy={busy} onSave={(patch) => update(patch, t.details.saved)} />
        </div>
      </div>
      <Button type="button" variant="ghost" className="mt-6 h-11 text-danger" onClick={() => { setRemoveError(null); setRemoving("customer"); }}><Trash2 /> {t.remove.button}</Button>

      <ConfirmDialog
        open={removing !== null} title={removing === "customer" ? t.remove.title : t.history.removeTitle} description={removing === "customer" ? t.remove.text(c.name) : t.history.removeText}
        confirmLabel={t.remove.confirm} cancelLabel={t.form.cancel} busy={busy} error={removeError} onConfirm={() => void confirmRemove()} onCancel={stopRemoving}
      />
    </div>
  );
}
