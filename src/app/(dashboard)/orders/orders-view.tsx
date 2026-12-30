"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import { AlertTriangle, Download, Pencil, Plus, Search, ShoppingBag, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog } from "@/components/ui/dialog";
import { Input, Label, Select } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, Td, Th } from "@/components/ui/table";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { StatusBadge } from "@/components/shared/status-badge";
import { deleteOrder, listOrders, listStores, markOrdersSeen, saveOrder, setOrderStatus } from "@/lib/commerce/repository";
import { filterOrders, needsCheck, ordersCsv, summarizeOrders, type OrderFilter } from "@/lib/commerce/summary";
import { NEW_ORDERS_EVENT, ORDERS_CHANGED_EVENT } from "@/components/layout/notifications-menu";
import { CURRENCIES, ORDER_FLAGS, ORDER_STATUSES, PAYMENT_STATUSES, type Order, type OrderStatus, type PaymentStatus, type Store } from "@/lib/commerce/types";
import { useList } from "@/lib/commerce/use-list";
import { formatCurrency, formatDate, formatNumber } from "@/lib/utils";
import { OrderDetails } from "./order-details";

const capital = (s: string) => s[0].toUpperCase() + s.slice(1);

const blank = (): Order => ({
  id: crypto.randomUUID(), storeId: null, reference: "", customerName: "", customerContact: "", items: 1, total: 0,
  currency: "USD", status: "pending", payment: "unpaid", orderedOn: new Date().toLocaleDateString("en-CA"),
  city: "", address: "", note: "",
});

export function OrdersView() {
  const { items: orders, error, refresh } = useList(listOrders);
  const { items: stores } = useList(listStores);
  const params = useSearchParams();
  const linked = params.get("q") ?? "";
  const [filter, setFilter] = React.useState<Omit<OrderFilter, "q">>({ status: "all", storeId: "", from: "", to: "" });
  const [openId, setOpenId] = React.useState<string | null>(null);
  const [q, setQ] = React.useState(linked);
  React.useEffect(() => setQ(linked), [linked]);
  const [editing, setEditing] = React.useState<Order | null>(null);
  const [toDelete, setToDelete] = React.useState<Order | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [deleteError, setDeleteError] = React.useState<string | null>(null);
  const close = React.useCallback(() => setEditing(null), []);
  const [statusError, setStatusError] = React.useState("");
  React.useEffect(() => {
    const reload = () => void refresh();
    window.addEventListener(NEW_ORDERS_EVENT, reload);
    return () => window.removeEventListener(NEW_ORDERS_EVENT, reload);
  }, [refresh]);

  async function changeStatus(id: string, status: OrderStatus) {
    setStatusError("");
    try {
      await setOrderStatus(id, status);
      await refresh();
    } catch (e) {
      setStatusError(e instanceof Error ? e.message : "Could not update the order.");
    }
  }

  // Opening an order reads its alert.
  const open = React.useCallback((o: Order) => {
    setOpenId(o.id);
    if (o.source === "checkout" && !o.seenAt) {
      void markOrdersSeen(o.id).then(async () => { window.dispatchEvent(new Event(ORDERS_CHANGED_EVENT)); await refresh(); }).catch(() => {});
    }
  }, [refresh]);
  // A notification links to /orders?order=<number>.
  const wanted = params.get("order");
  const followed = React.useRef<string | null>(null);
  React.useEffect(() => {
    if (!wanted) { followed.current = null; return; }
    if (followed.current === wanted) return;
    const found = orders?.find((o) => o.reference === wanted);
    if (found) { followed.current = wanted; open(found); }
  }, [wanted, orders, open]);
  // It may have arrived after this list was loaded.
  React.useEffect(() => { if (wanted) void refresh(); }, [wanted, refresh]);
  const closeDetails = React.useCallback(() => setOpenId(null), []);
  const opened = orders?.find((o) => o.id === openId);

  const summary = summarizeOrders(orders ?? []);
  const storeName = (id: string | null) => stores?.find((s) => s.id === id)?.name ?? "—";
  const rows = filterOrders(orders ?? [], { ...filter, q });
  const money = (values: { currency: string; value: number }[]) =>
    values.length ? values.map((v) => formatCurrency(v.value, v.currency)).join(" · ") : "—";

  function exportCsv() {
    const url = URL.createObjectURL(new Blob(["﻿" + ordersCsv(rows, stores ?? [])], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "storavid-orders.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  async function confirmDelete() {
    if (!toDelete) return;
    setBusy(true);
    setDeleteError(null);
    try {
      await deleteOrder(toDelete.id);
      window.dispatchEvent(new Event(ORDERS_CHANGED_EVENT));
      setToDelete(null);
      await refresh();
    } catch (e) {
      setDeleteError(e instanceof Error ? e.message : "Could not delete the order.");
    } finally { setBusy(false); }
  }

  return (
    <>
      <PageHeader
        title="Orders" description="Orders from your published pages and those you record yourself."
        actions={<>
          <Button variant="outline" onClick={exportCsv} disabled={rows.length === 0}><Download /> Export CSV</Button>
          <Button onClick={() => setEditing(blank())}><Plus /> Add order</Button>
        </>}
      />
      {error ? (
        <Card><EmptyState icon={AlertTriangle} title="Could not load your orders" description={error}><Button variant="outline" onClick={() => void refresh()}>Try again</Button></EmptyState></Card>
      ) : orders === null ? (
        <Skeleton className="h-64" />
      ) : (
        <>
          <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Total orders" value={formatNumber(summary.count)} />
            <StatCard label="Paid revenue" value={money(summary.revenue.map((r) => ({ currency: r.currency, value: r.total })))} hint="orders marked paid" />
            <StatCard label="Avg. paid order" value={money(summary.revenue.map((r) => ({ currency: r.currency, value: Math.round((r.total / r.paidOrders) * 100) / 100 })))} />
            <StatCard label="To fulfil" value={formatNumber(summary.toFulfil)} hint="pending, confirmed or processing" />
          </div>
          <Card>
            {orders.length === 0 ? (
              <EmptyState icon={ShoppingBag} title="No orders yet" description="Orders placed on your published pages appear here. You can also record one yourself.">
                <Button variant="outline" onClick={() => setEditing(blank())}><Plus /> Add order</Button>
              </EmptyState>
            ) : (
              <>
                <div className="grid gap-3 border-b border-line p-4 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_180px_180px_150px_150px]">
                  <div className="relative sm:col-span-2 lg:col-span-1">
                    <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
                    <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Order number, name or phone" className="pl-9" aria-label="Search orders" />
                  </div>
                  <Select aria-label="Filter by status" value={filter.status} onChange={(e) => setFilter({ ...filter, status: e.target.value as OrderFilter["status"] })}>
                    <option value="all">All statuses</option>
                    <option value="new">New, to confirm</option>
                    <option value="suspicious">Suspicious, to check</option>
                    {ORDER_STATUSES.filter((s) => s !== "pending").map((s) => <option key={s} value={s}>{capital(s)}</option>)}
                  </Select>
                  <Select aria-label="Filter by store" value={filter.storeId} onChange={(e) => setFilter({ ...filter, storeId: e.target.value })}>
                    <option value="">All stores</option>
                    {(stores ?? []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </Select>
                  <label className="flex items-center gap-2 text-xs text-muted">From<Input type="date" value={filter.from} onChange={(e) => setFilter({ ...filter, from: e.target.value })} /></label>
                  <label className="flex items-center gap-2 text-xs text-muted">To<Input type="date" value={filter.to} onChange={(e) => setFilter({ ...filter, to: e.target.value })} /></label>
                </div>
                {statusError && <p role="alert" className="px-4 py-2 text-sm text-accent-ink">{statusError}</p>}
                {rows.length === 0 ? (
                  <EmptyState icon={ShoppingBag} title="No orders match" description="Adjust the filters or the search term." />
                ) : (
                  <Table className="md:[&_td]:px-3 md:[&_th]:px-3">
                    <thead><tr><Th>Order</Th><Th>Customer</Th><Th>Product</Th><Th>Payment</Th><Th>Status</Th><Th className="text-right">Total</Th><Th><span className="sr-only">Actions</span></Th></tr></thead>
                    <tbody>
                      {rows.map((o) => (
                        <tr key={o.id} className="hover:bg-cream/40">
                          <Td label="Order" className="font-medium">
                            <button type="button" className="font-medium underline underline-offset-4 pointer-coarse:min-h-11" aria-label={`Open order ${o.reference || "for " + o.customerName}`} onClick={() => open(o)}>{o.reference || "Open"}</button>
                            {o.source === "checkout" && !o.seenAt && <span className="ml-2 rounded-full bg-accent px-2 py-0.5 text-[10px] font-semibold text-white">New</span>}
                            {needsCheck(o) && <p className="text-xs font-normal text-accent-ink">Check by phone</p>}
                            <p className="text-xs font-normal text-muted">{formatDate(o.orderedOn)}</p>
                          </Td>
                          <Td label="Customer"><p>{o.customerName}</p><p className="text-xs text-muted">{o.customerContact}</p>{o.city && <p className="text-xs text-muted">{o.city}</p>}</Td>
                          <Td label="Product" className="text-muted"><p className="md:max-w-44 md:truncate">{o.productName || "—"}{o.items > 1 && ` × ${o.items}`}</p><p className="text-xs md:max-w-44 md:truncate">{storeName(o.storeId)}</p></Td>
                          <Td label="Payment"><StatusBadge status={o.payment} /></Td>
                          <Td label="Status">
                            <Select aria-label={`Status of order for ${o.customerName}`} className="h-8 w-36 max-md:ml-auto" value={o.status} onChange={(e) => void changeStatus(o.id, e.target.value as OrderStatus)}>
                              {ORDER_STATUSES.map((s) => <option key={s} value={s}>{capital(s)}</option>)}
                            </Select>
                          </Td>
                          <Td label="Total" className="text-right font-medium">{formatCurrency(o.total, o.currency)}</Td>
                          <Td className="whitespace-nowrap text-right">
                            <Button variant="ghost" size="sm" aria-label={`Edit order for ${o.customerName}`} onClick={() => setEditing(o)}><Pencil /></Button>
                            <Button variant="ghost" size="sm" aria-label={`Delete order for ${o.customerName}`} onClick={() => { setDeleteError(null); setToDelete(o); }}><Trash2 /></Button>
                          </Td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                )}
              </>
            )}
          </Card>
        </>
      )}
      <Dialog open={editing !== null} title={orders?.some((o) => o.id === editing?.id) ? "Edit order" : "Add order"} onClose={close}>
        {editing && <OrderForm key={editing.id} order={editing} stores={stores ?? []} onSaved={async () => { close(); await refresh(); }} />}
      </Dialog>
      <Dialog open={!!opened} title={`Order ${opened?.reference ?? ""}`} onClose={closeDetails}>
        {opened && <OrderDetails key={opened.id} order={opened} storeName={storeName(opened.storeId)} onChanged={refresh}
          otherOrders={(orders ?? []).filter((o) => o.id !== opened.id && o.customerContact && o.customerContact.replace(/\D/g, "") === opened.customerContact.replace(/\D/g, "")).length} />}
      </Dialog>
      <ConfirmDialog
        open={toDelete !== null} title="Delete this order?" description={`The order for ${toDelete?.customerName} will be removed permanently.`}
        busy={busy} error={deleteError} onConfirm={() => void confirmDelete()} onCancel={() => setToDelete(null)}
      />
    </>
  );
}

function OrderForm({ order, stores, onSaved }: { order: Order; stores: Store[]; onSaved: () => Promise<void> }) {
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState("");

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const text = (name: string) => String(data.get(name) ?? "").trim();
    if (!text("customerName")) return setError("Enter the customer's name.");
    setSaving(true);
    setError("");
    try {
      await saveOrder({
        id: order.id, storeId: text("storeId") || null, reference: text("reference"), customerName: text("customerName"),
        customerContact: text("customerContact"), city: text("city"), address: text("address"), note: text("note"), items: Number(text("items")), total: Number(text("total")), currency: text("currency"),
        status: text("status") as OrderStatus, payment: text("payment") as PaymentStatus, orderedOn: text("orderedOn"),
      });
      await onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the order.");
      setSaving(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-2">
      <div><Label htmlFor="customerName">Customer name</Label><Input id="customerName" name="customerName" required maxLength={120} defaultValue={order.customerName} /></div>
      <div><Label htmlFor="customerContact">Phone or email</Label><Input id="customerContact" name="customerContact" maxLength={200} defaultValue={order.customerContact} /></div>
      <div><Label htmlFor="city">City</Label><Input id="city" name="city" maxLength={80} defaultValue={order.city} /></div>
      <div><Label htmlFor="address">Address</Label><Input id="address" name="address" maxLength={300} defaultValue={order.address} /></div>
      <div className="sm:col-span-2"><Label htmlFor="note">Note</Label><Input id="note" name="note" maxLength={500} defaultValue={order.note} /></div>
      <div><Label htmlFor="reference">Order number</Label><Input id="reference" name="reference" maxLength={60} placeholder="Optional" defaultValue={order.reference} /></div>
      <div><Label htmlFor="orderedOn">Date</Label><Input id="orderedOn" name="orderedOn" type="date" required defaultValue={order.orderedOn} /></div>
      <div><Label htmlFor="items">Items</Label><Input id="items" name="items" type="number" min={1} step={1} required defaultValue={order.items} /></div>
      <div className="grid grid-cols-[1fr_96px] gap-2">
        <div><Label htmlFor="total">Total</Label><Input id="total" name="total" type="number" min={0} max={9999999999} step="0.01" required defaultValue={order.total || ""} /></div>
        <div><Label htmlFor="currency">Currency</Label><Select id="currency" name="currency" defaultValue={order.currency}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</Select></div>
      </div>
      <div><Label htmlFor="payment">Payment</Label><Select id="payment" name="payment" defaultValue={order.payment}>{PAYMENT_STATUSES.map((s) => <option key={s} value={s}>{capital(s)}</option>)}</Select></div>
      <div><Label htmlFor="status">Status</Label><Select id="status" name="status" defaultValue={order.status}>{ORDER_STATUSES.map((s) => <option key={s} value={s}>{capital(s)}</option>)}</Select></div>
      <div className="sm:col-span-2"><Label htmlFor="storeId">Store</Label><Select id="storeId" name="storeId" defaultValue={order.storeId ?? ""}><option value="">No store</option>{stores.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></div>
      {error && <p role="alert" className="text-sm text-accent-ink sm:col-span-2">{error}</p>}
      <div className="sm:col-span-2"><Button type="submit" disabled={saving}>{saving ? "Saving…" : "Save order"}</Button></div>
    </form>
  );
}
