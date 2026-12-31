"use client";

import * as React from "react";
import Link from "next/link";
import { AlertTriangle, Download, Plus, Search, Trash2, Upload, Users } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog } from "@/components/ui/dialog";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, Td, Th } from "@/components/ui/table";
import { useList } from "@/lib/commerce/use-list";
import { customersCsv, readCustomerCsv } from "@/lib/crm/csv";
import { addCustomer, importCustomers, listCrmCustomers, listCrmOrders } from "@/lib/crm/repository";
import { customerTotals, filterCustomers, joinCustomers, parseTags, phoneKey, SEGMENTS, type Segment } from "@/lib/crm/summary";
import { deleteCustomer } from "@/lib/storefront/repository";
import { cn, formatCurrency, formatDate } from "@/lib/utils";

/** Today on the merchant's clock, as yyyy-mm-dd. */
export const today = () => new Date().toLocaleDateString("sv-SE");

export function CustomersView() {
  const { items: customers, error, refresh } = useList(listCrmCustomers);
  const { items: orders, error: ordersError, refresh: refreshOrders } = useList(listCrmOrders);
  const [q, setQ] = React.useState("");
  const [segment, setSegment] = React.useState<Segment>("all");
  const [tag, setTag] = React.useState("");
  const [adding, setAdding] = React.useState(false);
  const [toDelete, setToDelete] = React.useState<{ id: string; name: string } | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [deleteError, setDeleteError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<{ text: string; bad?: boolean } | null>(null);
  const file = React.useRef<HTMLInputElement>(null);

  const all = React.useMemo(() => (customers && orders ? joinCustomers(customers, orders) : null), [customers, orders]);
  const rows = all && filterCustomers(all, { q, segment, tag }, today());
  const totals = all && customerTotals(all, today());
  const tags = [...new Set(customers?.flatMap((c) => c.tags) ?? [])].sort();

  async function confirmDelete() {
    if (!toDelete) return;
    setBusy(true);
    setDeleteError(null);
    try {
      await deleteCustomer(toDelete.id);
      setToDelete(null);
      await refresh();
    } catch (e) {
      setDeleteError(e instanceof Error ? e.message : "Could not delete the customer.");
    } finally { setBusy(false); }
  }

  async function importFile(chosen: File | undefined) {
    if (!chosen) return;
    setNotice(null);
    setBusy(true);
    try {
      if (chosen.size > 1_000_000) throw new Error("Choose a CSV file under 1 MB.");
      const read = readCustomerCsv(await chosen.text());
      if (read.error) throw new Error(read.error);
      const added = read.customers.length ? await importCustomers(read.customers) : 0;
      const already = read.customers.length - added;
      setNotice({ text: `${added} added. ${already} already in your list. ${read.skipped} skipped (no name or phone, or repeated).` });
      await refresh();
    } catch (e) {
      setNotice({ text: e instanceof Error ? e.message : "Could not import the file.", bad: true });
    } finally {
      setBusy(false);
      if (file.current) file.current.value = "";
    }
  }

  function exportFile() {
    if (!rows?.length) return;
    const url = URL.createObjectURL(new Blob(["\ufeff" + customersCsv(rows)], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `customers-${today()}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  const failed = error ?? ordersError;
  return (
    <>
      <PageHeader title="Customers" description="Everyone who has ordered from you, and the contacts you add." />
      <input ref={file} type="file" accept=".csv,text/csv" className="sr-only" tabIndex={-1} aria-label="CSV file to import" onChange={(e) => void importFile(e.target.files?.[0])} />
      <div className="mb-4 flex flex-wrap gap-2">
        <Button onClick={() => setAdding(true)}><Plus /> Add customer</Button>
        <Button variant="outline" disabled={busy} onClick={() => file.current?.click()}><Upload /> Import CSV</Button>
        <Button variant="outline" disabled={!rows?.length} onClick={exportFile}><Download /> Export CSV</Button>
      </div>
      {notice && <p role={notice.bad ? "alert" : "status"} className={cn("mb-4 text-sm", notice.bad ? "text-accent-ink" : "text-muted")}>{notice.text}</p>}
      {failed ? (
        <Card><EmptyState icon={AlertTriangle} title="Could not load your customers" description={failed}><Button variant="outline" onClick={() => { void refresh(); void refreshOrders(); }}>Try again</Button></EmptyState></Card>
      ) : !rows || !totals ? (
        <Skeleton className="h-64" />
      ) : totals.total === 0 ? (
        <Card><EmptyState icon={Users} title="No customers yet" description="They are added automatically when an order includes a phone number. You can also add or import them." /></Card>
      ) : (
        <>
          <dl className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {([["Customers", totals.total], ["First order", totals.new], ["Returning", totals.returning], ["Follow-ups due", totals.due]] as const).map(([label, value]) => (
              <Card key={label} className="p-4"><dt className="text-xs text-muted">{label}</dt><dd className="mt-1 text-2xl font-semibold">{value}</dd></Card>
            ))}
          </dl>
          <Card>
            <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row sm:flex-wrap sm:items-center">
              <div className="relative sm:w-72">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
                <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, phone, city or tag" className="pl-9" aria-label="Search customers" />
              </div>
              <select value={segment} onChange={(e) => setSegment(e.target.value as Segment)} aria-label="Customer group" className="h-11 rounded-lg border border-line bg-white px-3 text-sm sm:h-10">
                {SEGMENTS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
              </select>
              {tags.length > 0 && (
                <select value={tag} onChange={(e) => setTag(e.target.value)} aria-label="Tag" className="h-11 rounded-lg border border-line bg-white px-3 text-sm sm:h-10">
                  <option value="">Any tag</option>
                  {tags.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              )}
            </div>
            {rows.length === 0 ? (
              <EmptyState icon={Users} title="No customers match" description="Try another search or group." />
            ) : (
              <Table>
                <thead><tr><Th>Customer</Th><Th>City</Th><Th>Tags</Th><Th>Orders</Th><Th>Delivered</Th><Th>Last order</Th><Th className="text-right">Paid</Th><Th><span className="sr-only">Actions</span></Th></tr></thead>
                <tbody>
                  {rows.map(({ customer: c, stats }) => (
                    <tr key={c.id} className="hover:bg-cream/40">
                      <Td label="Customer"><Link href={`/customers/${c.id}`} className="font-medium underline">{c.name}</Link><p className="text-xs text-muted">{c.phone}</p></Td>
                      <Td label="City">{c.city || "—"}</Td>
                      <Td label="Tags" className="text-muted md:max-w-48">{c.tags.join(", ") || "—"}</Td>
                      <Td label="Orders">{stats.orders.length}</Td>
                      <Td label="Delivered">{stats.delivered}</Td>
                      <Td label="Last order" className="text-muted">{stats.lastOrderOn ? formatDate(stats.lastOrderOn) : "—"}</Td>
                      <Td label="Paid" className="text-right font-medium">{stats.paid.map((p) => formatCurrency(p.total, p.currency)).join(" · ") || "—"}</Td>
                      <Td className="text-right"><Button variant="ghost" size="sm" aria-label={`Delete customer ${c.name}`} onClick={() => { setDeleteError(null); setToDelete(c); }}><Trash2 /></Button></Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
          </Card>
        </>
      )}
      <AddCustomer open={adding} onClose={() => setAdding(false)} onAdded={() => { setAdding(false); void refresh(); }} />
      <ConfirmDialog
        open={toDelete !== null} title="Delete this customer?" description={`${toDelete?.name} and your notes about them are removed. Their orders are kept until you delete them.`}
        busy={busy} error={deleteError} onConfirm={() => void confirmDelete()} onCancel={() => setToDelete(null)}
      />
    </>
  );
}

const EMPTY = { name: "", phone: "", email: "", city: "", address: "", tags: "" };

function AddCustomer({ open, onClose, onAdded }: { open: boolean; onClose: () => void; onAdded: () => void }) {
  const [form, setForm] = React.useState(EMPTY);
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const close = React.useCallback(() => { setForm(EMPTY); setError(null); onClose(); }, [onClose]);
  const field = (key: keyof typeof EMPTY, label: string, max: number, extra: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <FormField id={`customer-${key}`} label={label} required={key === "name" || key === "phone"}>
      <Input id={`customer-${key}`} maxLength={max} value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} {...extra} />
    </FormField>
  );

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!form.name.trim() || phoneKey(form.phone).length < 6) return setError("Enter a name and a phone number with at least 6 digits.");
    setBusy(true);
    setError(null);
    try {
      await addCustomer({ name: form.name.trim(), phone: form.phone.trim(), email: form.email.trim(), city: form.city.trim(), address: form.address.trim(), tags: parseTags(form.tags) });
      setForm(EMPTY);
      onAdded();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not add the customer.");
    } finally { setBusy(false); }
  }

  return (
    <Dialog open={open} title="Add a customer" onClose={close}>
      <form onSubmit={(e) => void submit(e)} className="grid gap-4 sm:grid-cols-2" noValidate>
        {field("name", "Name", 120)}
        {field("phone", "Phone, with country code", 40, { type: "tel", inputMode: "tel" })}
        {field("email", "Email", 200, { type: "email" })}
        {field("city", "City", 80)}
        {field("address", "Address", 300)}
        {field("tags", "Tags, separated by commas", 300)}
        {error && <p role="alert" className="text-sm text-accent-ink sm:col-span-2">{error}</p>}
        <div className="flex justify-end gap-2 sm:col-span-2">
          <Button type="button" variant="outline" onClick={close}>Cancel</Button>
          <Button type="submit" disabled={busy}>{busy ? "Adding…" : "Add customer"}</Button>
        </div>
      </form>
    </Dialog>
  );
}
