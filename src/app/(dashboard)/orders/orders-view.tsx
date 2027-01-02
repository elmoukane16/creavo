"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Check, CircleAlert, Download, Phone, Plus, Search, SlidersHorizontal } from "lucide-react";
import { useT } from "@/lib/i18n/use-t";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog } from "@/components/ui/dialog";
import { Input, Label, Select } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { isClosed, nextToCall, OPEN_TABS } from "@/lib/commerce/calling";
import { suggestCurrency } from "@/lib/commerce/currency";
import { CURRENCIES, currencyOptions } from "@/lib/currency";
import { formatMoney } from "@/lib/commerce/money";
import { deleteOrder, listOrders, listStores, markOrdersSeen, saveOrder } from "@/lib/commerce/repository";
import { filterOrders, ordersCsv, summarizeOrders, type OrderFilter } from "@/lib/commerce/summary";
import { NEW_ORDERS_EVENT, ORDERS_CHANGED_EVENT } from "@/components/layout/notifications-menu";
import { ORDER_STATUSES, PAYMENT_STATUSES, type Order, type OrderStatus, type PaymentStatus, type Store } from "@/lib/commerce/types";
import { useList } from "@/lib/commerce/use-list";
import { productRepository } from "@/lib/products";
import { listPages } from "@/lib/storefront/repository";
import { cn, formatNumber } from "@/lib/utils";
import { OrderDetails } from "./order-details";
import { OrderList } from "./order-list";
import { OrderPanel, useWide } from "./order-panel";

const capital = (s: string) => s[0].toUpperCase() + s.slice(1);
const card = "min-w-0 rounded-card border border-line bg-surface shadow-xs";
/** Two short lines on a phone when the words are long, as in French. */
const action = "h-auto min-h-12 px-3 py-1 leading-tight pointer-coarse:h-auto whitespace-normal sm:min-h-[42px] sm:px-5 sm:whitespace-nowrap";
const accent = "bg-accent bg-(image:--primary) text-on-accent hover:brightness-110";

const blank = (): Order => ({
  id: crypto.randomUUID(), storeId: null, reference: "", customerName: "", customerContact: "", items: 1, total: 0,
  currency: "", status: "pending", payment: "unpaid", orderedOn: new Date().toLocaleDateString("en-CA"),
  city: "", address: "", note: "",
});

const TABS = ["all", ...OPEN_TABS, "closed"] as const;
type Tab = (typeof TABS)[number];
const noFilter = { storeId: "", from: "", to: "", check: false };

export function OrdersView() {
  const tr = useT();
  const { items: orders, error, refresh } = useList(listOrders);
  const { items: stores } = useList(listStores);
  const wide = useWide();
  const params = useSearchParams();
  const linked = params.get("q") ?? "";
  const [tab, setTab] = React.useState<Tab>("all");
  const [filter, setFilter] = React.useState<Omit<OrderFilter, "q" | "status"> & { check: boolean }>(noFilter);
  const [filtering, setFiltering] = React.useState(false);
  const [openId, setOpenId] = React.useState<string | null>(null);
  // Set when an order opens from "Start calling" or "Next to call", so the keyboard follows.
  const [calling, setCalling] = React.useState(false);
  const [tried, setTried] = React.useState<ReadonlySet<string>>(new Set());
  const [q, setQ] = React.useState(linked);
  React.useEffect(() => setQ(linked), [linked]);
  const [editing, setEditing] = React.useState<Order | null>(null);
  const [toDelete, setToDelete] = React.useState<Order | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [deleteError, setDeleteError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState("");
  const close = React.useCallback(() => setEditing(null), []);
  React.useEffect(() => {
    const reload = () => void refresh();
    window.addEventListener(NEW_ORDERS_EVENT, reload);
    return () => window.removeEventListener(NEW_ORDERS_EVENT, reload);
  }, [refresh]);

  // Opening an order reads its alert.
  const open = React.useCallback((o: Order, call = false) => {
    setOpenId(o.id);
    setCalling(call);
    setNotice("");
    if (o.source === "checkout" && !o.seenAt) {
      void markOrdersSeen(o.id).then(async () => { window.dispatchEvent(new Event(ORDERS_CHANGED_EVENT)); await refresh(); }).catch(() => {});
    }
  }, [refresh]);
  // A notification links to /orders?order=<number>, and a Google Sheet to /orders?order=<id>.
  const wanted = params.get("order");
  const followed = React.useRef<string | null>(null);
  React.useEffect(() => {
    if (!wanted) { followed.current = null; return; }
    if (followed.current === wanted) return;
    const found = orders?.find((o) => o.reference === wanted || o.id === wanted);
    if (found) { followed.current = wanted; open(found); }
  }, [wanted, orders, open]);
  // It may have arrived after this list was loaded.
  React.useEffect(() => { if (wanted) void refresh(); }, [wanted, refresh]);
  const closeDetails = React.useCallback(() => setOpenId(null), []);

  const all = orders ?? [];
  const opened = all.find((o) => o.id === openId);
  const mixed = new Set(all.map((o) => o.currency)).size > 1;
  const storeName = (id: string | null) => stores?.find((s) => s.id === id)?.name ?? "—";

  // The search and filters come first; the tabs then divide what is left, so their counts match the list.
  const matching = filterOrders(all, { ...filter, q, status: filter.check ? "suspicious" : "all" });
  const inTab = (t: Tab) => matching.filter((o) => t === "all" || (t === "closed" ? isClosed(o.status) : o.status === t));
  const rows = inTab(tab);
  const active = [filter.storeId, filter.from, filter.to, filter.check].filter(Boolean).length;
  const pending = all.filter((o) => o.status === "pending").length;

  function startCalling() {
    // Within the current filters when they contain someone to call, such as one store; otherwise everyone.
    const first = nextToCall(matching, null, tried) ?? nextToCall(all, null, tried);
    if (!first) return;
    if (!matching.includes(first)) { setFilter(noFilter); setQ(""); }
    setTab("pending");
    open(first, true);
  }
  const queue = opened && matching.includes(opened) ? matching : all;
  const next = opened ? nextToCall(queue, opened.id, tried) ?? nextToCall(all, opened.id, tried) : null;

  function exportCsv() {
    const url = URL.createObjectURL(new Blob(["\ufeff" + ordersCsv(rows, stores ?? [])], { type: "text/csv;charset=utf-8" }));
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
      setOpenId(null);
      setNotice("Order deleted.");
      await refresh();
    } catch (e) {
      setDeleteError(e instanceof Error ? e.message : "Could not delete the order.");
    } finally { setBusy(false); }
  }

  const phoneOf = (o: Order) => o.customerContact.replace(/\D/g, "");
  const details = opened && (
    <OrderDetails
      key={opened.id} order={opened} storeName={storeName(opened.storeId)} mixed={mixed} next={next} focusTitle={calling || !wide}
      otherOrders={all.filter((o) => o.id !== opened.id && phoneOf(opened) && phoneOf(o) === phoneOf(opened)).length}
      onChanged={refresh} onTried={() => setTried((t) => new Set(t).add(opened.id))} onNext={() => next && open(next, true)} onClose={closeDetails}
      onEdit={() => setEditing(opened)} onDelete={() => { setDeleteError(null); setToDelete(opened); }}
    />
  );

  return (
    <div className="flex flex-col gap-3 sm:gap-5">
      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:gap-2.5">
        {pending > 0 && <Button className={cn(action, accent, "col-span-2")} onClick={startCalling}><Phone /> {tr("Start calling ({n})", { n: formatNumber(pending) })}</Button>}
        <Button variant={pending ? "outline" : "default"} className={cn(action, !pending && accent, !all.length && "col-span-2")} onClick={() => setEditing(blank())}><Plus /> {tr("Add order")}</Button>
        {all.length > 0 && <Button variant="outline" className={action} onClick={exportCsv} disabled={rows.length === 0}><Download /> {tr("Export CSV")}</Button>}
      </div>

      <div role="status" className="empty:-mb-3 sm:empty:-mb-5">{notice && <p className="flex items-center gap-2 rounded-field bg-success-soft px-4 py-2.5 text-sm font-medium text-success"><Check className="size-4 shrink-0" />{tr(notice)}</p>}</div>
      {error && orders && <p role="alert" className="rounded-field bg-danger-soft px-4 py-2.5 text-sm font-medium text-danger">{tr(error)} {tr("The list may be out of date.")} <button type="button" className="underline underline-offset-4" onClick={() => void refresh()}>{tr("Try again")}</button></p>}

      {orders === null ? (error ? (
        <section role="alert" className={card}><Message bad title={tr("Could not load your orders")} text={error.startsWith("Could not load") ? tr("Check your connection, then try again.") : tr(error)}><Button variant="outline" onClick={() => void refresh()}>{tr("Try again")}</Button></Message></section>
      ) : <div role="status" aria-label={tr("Loading orders")} className="space-y-5"><Skeleton className="hidden h-24 sm:block" /><Skeleton className="h-80" /></div>
      ) : orders.length === 0 ? (
        <section className={card}>
          <Message title={tr("No orders yet")} text={tr("Publish a landing page and share its link. Each order will arrive here, ready for you to call the buyer.")}>
            <Button asChild variant="outline"><Link href="/landing-pages">{tr("Open landing pages")}</Link></Button>
          </Message>
        </section>
      ) : (
        <>
          <Totals orders={orders} mixed={mixed} />
          <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 min-[1360px]:grid-cols-[minmax(0,1fr)_380px]">
            <section aria-label={tr("Orders")} className={cn(card, "overflow-hidden")}>
              <div role="group" aria-label={tr("Status")} className="flex gap-0.5 overflow-x-auto border-b border-line px-1 pt-1 [scrollbar-width:none] sm:px-2.5">
                {TABS.map((t) => {
                  const n = inTab(t).length;
                  return (
                    <button
                      key={t} type="button" aria-pressed={t === tab} onClick={() => setTab(t)}
                      className={cn("-mb-px min-h-11 shrink-0 border-b-2 px-[11px] text-sm whitespace-nowrap transition-colors", t === tab ? "border-accent font-semibold" : "border-transparent font-medium text-muted hover:text-ink")}
                    >
                      {t === "all" ? tr("All orders") : tr(capital(t))}<span className={cn("ml-1.5 text-xs font-medium tabular-nums", t === "pending" && n > 0 ? "rounded-full bg-cream px-1.5 py-0.5 font-semibold text-ink" : "text-muted")}>{formatNumber(n)}</span>
                    </button>
                  );
                })}
              </div>
              <div className="flex gap-2.5 px-3 py-3 sm:px-4">
                <div className="relative min-w-0 flex-1">
                  <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
                  <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr("Name or phone…")} className="h-11 pl-9" aria-label={tr("Search orders")} />
                </div>
                <Button variant="outline" className="h-11" aria-expanded={filtering} aria-controls="order-filters" onClick={() => setFiltering((f) => !f)}>
                  <SlidersHorizontal className="text-muted" /> {tr("Filters")}
                  {active > 0 && <span className="rounded-full bg-accent px-1.5 text-[11px] leading-[18px] font-semibold text-on-accent">{active}<span className="sr-only"> {tr("active")}</span></span>}
                </Button>
              </div>
              {filtering && (
                <div id="order-filters" className="grid grid-cols-2 items-end gap-3 px-3 pb-3.5 text-[13px] text-muted sm:flex sm:flex-wrap sm:px-4 [&_input:not([type=checkbox])]:mt-1 [&_input:not([type=checkbox])]:h-11 [&_select]:mt-1 [&_select]:h-11">
                  <label className="col-span-2 sm:w-44">{tr("Store")}
                    <Select value={filter.storeId} onChange={(e) => setFilter({ ...filter, storeId: e.target.value })}>
                      <option value="">{tr("All stores")}</option>
                      {(stores ?? []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                    </Select>
                  </label>
                  <label className="min-w-0 sm:w-40">{tr("From")}<Input type="date" value={filter.from} max={filter.to || undefined} onChange={(e) => setFilter({ ...filter, from: e.target.value })} /></label>
                  <label className="min-w-0 sm:w-40">{tr("To")}<Input type="date" value={filter.to} min={filter.from || undefined} onChange={(e) => setFilter({ ...filter, to: e.target.value })} /></label>
                  <label className="col-span-2 flex min-h-11 items-center gap-2 text-sm text-ink"><input type="checkbox" className="size-[18px] accent-accent-ink" checked={filter.check} onChange={(e) => setFilter({ ...filter, check: e.target.checked })} /> {tr("Only orders to check first")}</label>
                  {active > 0 && <button type="button" className="col-span-2 min-h-11 text-left underline underline-offset-4 hover:text-ink" onClick={() => setFilter(noFilter)}>{tr("Clear filters")}</button>}
                </div>
              )}
              {rows.length > 0 ? <OrderList orders={rows} selectedId={opened?.id ?? null} mixed={mixed} onOpen={open} />
                : <div className="border-t border-line"><Message title={tr("No orders match")} text={q || active ? tr("Try another status, or clear the search and filters.") : tr("There are no orders with this status.")} /></div>}
            </section>
            <OrderPanel wide={wide} openId={opened?.id ?? null} covered={editing !== null || toDelete !== null} onClose={closeDetails}>
              {details ?? <Message title={tr("Choose an order")} text={tr("Its customer, delivery details and history open here, so you can work through the list without losing your place.")} />}
            </OrderPanel>
          </div>
        </>
      )}

      <Dialog open={editing !== null} title={all.some((o) => o.id === editing?.id) ? tr("Edit order") : tr("Add order")} onClose={close}>
        {editing && <OrderForm key={editing.id} order={editing} isNew={!all.some((o) => o.id === editing.id)} orders={all} stores={stores ?? []} onSaved={async () => { close(); setNotice("Order saved."); await refresh(); }} />}
      </Dialog>
      <ConfirmDialog
        open={toDelete !== null} title={tr("Delete this order?")} description={tr("The order for {x} will be removed permanently.", { x: toDelete?.customerName })}
        busy={busy} error={deleteError} onConfirm={() => void confirmDelete()} onCancel={() => setToDelete(null)}
      />
    </div>
  );
}

function Message({ title, text, bad, children }: { title: string; text: string; bad?: boolean; children?: React.ReactNode }) {
  const tr = useT();
  return (
    <div className="px-6 py-7 text-sm">
      {bad && <CircleAlert aria-hidden className="mb-2 size-5 text-danger" />}
      <p className="font-semibold">{tr(title)}</p>
      <p className="mt-0.5 max-w-[52ch] text-muted">{tr(text)}</p>
      {children && <div className="mt-4">{children}</div>}
    </div>
  );
}

/** Above the list, except on phones, where the orders come first. */
function Totals({ orders, mixed }: { orders: Order[]; mixed: boolean }) {
  const tr = useT();
  const { toFulfil, revenue } = summarizeOrders(orders);
  const paid = revenue.reduce((n, r) => n + r.paidOrders, 0);
  const amounts = (value: (r: (typeof revenue)[number]) => number) => revenue.length ? revenue.map((r) => formatMoney(value(r), r.currency, mixed)) : ["—"];
  const cells = [
    { label: "To fulfil", lines: [formatNumber(toFulfil)], hint: "pending, confirmed or processing" },
    { label: "Paid revenue", lines: amounts((r) => r.total), hint: paid === 1 ? tr("1 order marked paid") : paid ? tr("{n} orders marked paid", { n: formatNumber(paid) }) : tr("no order marked paid yet") },
    { label: "Average paid order", lines: amounts((r) => Math.round((r.total / r.paidOrders) * 100) / 100), hint: "paid orders only" },
  ];
  return (
    <section aria-label={tr("Totals")} className="order-last grid grid-cols-2 gap-px overflow-hidden rounded-card border border-line bg-line shadow-xs sm:order-none sm:grid-cols-3">
      {cells.map((c, i) => (
        <div key={c.label} className={cn("min-w-0 bg-surface px-4 py-3.5 sm:px-5 sm:py-4", i === 0 && "col-span-2 sm:col-span-1")}>
          <p className="text-sm font-medium text-muted">{tr(c.label)}</p>
          {c.lines.map((l) => <p key={l} className="mt-0.5 text-[clamp(1rem,5vw,1.25rem)] leading-tight font-semibold tracking-tight break-words tabular-nums sm:text-[22px]">{tr(l)}</p>)}
          <p className="mt-0.5 text-[13px] text-muted">{tr(c.hint)}</p>
        </div>
      ))}
    </section>
  );
}

function OrderForm({ order, isNew: startsNew, orders, stores, onSaved }: { order: Order; isNew: boolean; orders: Order[]; stores: Store[]; onSaved: () => Promise<void> }) {
  const tr = useT();
  // Settled when the form opens: saving adds the order to the list before the form closes.
  const [isNew] = React.useState(startsNew);
  const [storeId, setStoreId] = React.useState(order.storeId ?? "");
  const [chosen, setChosen] = React.useState(isNew ? null : order.currency);
  const [sales, setSales] = React.useState<{ pages: { currency: string; storeId: string | null }[]; products: { currency: string }[] }>({ pages: [], products: [] });
  // Only a new order needs a suggestion, and the products only matter while there are no orders.
  const wantsProducts = isNew && orders.length === 0;
  React.useEffect(() => {
    if (!isNew) return;
    let open = true;
    void Promise.allSettled([listPages(), wantsProducts ? productRepository.list() : []]).then(([pages, products]) => {
      if (open) setSales({ pages: pages.status === "fulfilled" ? pages.value : [], products: products.status === "fulfilled" ? products.value : [] });
    });
    return () => { open = false; };
  }, [isNew, wantsProducts]);
  // Follows the chosen store until the merchant picks a currency. An existing order keeps its own.
  const suggestion = suggestCurrency({ orders, stores, ...sales }, storeId || null);
  const currency = chosen ?? suggestion.currency;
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
      <div><Label htmlFor="customerName">{tr("Customer name")}</Label><Input id="customerName" name="customerName" required maxLength={120} defaultValue={order.customerName} /></div>
      <div><Label htmlFor="customerContact">{tr("Phone or email")}</Label><Input id="customerContact" name="customerContact" maxLength={200} defaultValue={order.customerContact} /></div>
      <div><Label htmlFor="city">{tr("City")}</Label><Input id="city" name="city" maxLength={80} defaultValue={order.city} /></div>
      <div><Label htmlFor="address">{tr("Address")}</Label><Input id="address" name="address" maxLength={300} defaultValue={order.address} /></div>
      <div className="sm:col-span-2"><Label htmlFor="note">{tr("Note")}</Label><Input id="note" name="note" maxLength={500} defaultValue={order.note} /></div>
      <div><Label htmlFor="reference">{tr("Order number")}</Label><Input id="reference" name="reference" maxLength={60} placeholder={tr("Optional")} defaultValue={order.reference} /></div>
      <div><Label htmlFor="orderedOn">{tr("Date")}</Label><Input id="orderedOn" name="orderedOn" type="date" required defaultValue={order.orderedOn} /></div>
      <div><Label htmlFor="items">{tr("Items")}</Label><Input id="items" name="items" type="number" min={1} step={1} required readOnly={order.channel === "store"} defaultValue={order.items} />{order.channel === "store" && <p className="mt-1 text-xs text-muted">{tr("Fixed by what the buyer ordered.")}</p>}</div>
      <div className="grid grid-cols-[1fr_112px] gap-2">
        <div><Label htmlFor="total">{tr("Total")}</Label><Input id="total" name="total" type="number" min={0} max={9999999999} step="0.01" required defaultValue={order.total || ""} /></div>
        <div><Label htmlFor="currency">{tr("Currency")}</Label><Select id="currency" name="currency" required value={currency} onChange={(e) => setChosen(e.target.value)} aria-describedby={isNew && chosen === null ? "currency-reason" : undefined}>
          {!currency && <option value="" disabled>{tr("Choose")}</option>}
          {currencyOptions(order.currency, currency, ...[...orders, ...stores, ...sales.pages, ...sales.products].map((x) => x.currency)).map((c) => <option key={c} value={c}>{tr(c)}</option>)}
        </Select></div>
        <p className="col-span-2 -mt-1 text-[13px] text-muted">
          {CURRENCIES[currency] && `${tr(CURRENCIES[currency].name)}. `}{isNew && chosen === null && <span id="currency-reason">{tr(suggestion.reason)}</span>}
        </p>
      </div>
      <div><Label htmlFor="payment">{tr("Payment")}</Label><Select id="payment" name="payment" defaultValue={order.payment}>{PAYMENT_STATUSES.map((s) => <option key={s} value={s}>{tr(capital(s))}</option>)}</Select></div>
      <div><Label htmlFor="status">{tr("Status")}</Label><Select id="status" name="status" defaultValue={order.status}>{ORDER_STATUSES.map((s) => <option key={s} value={s}>{tr(capital(s))}</option>)}</Select></div>
      <div className="sm:col-span-2"><Label htmlFor="storeId">{tr("Store")}</Label><Select id="storeId" name="storeId" value={storeId} onChange={(e) => setStoreId(e.target.value)}><option value="">{tr("No store")}</option>{stores.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></div>
      {error && <p role="alert" className="text-sm text-danger sm:col-span-2">{tr(error)}</p>}
      <div className="sm:col-span-2"><Button type="submit" disabled={saving}>{saving ? tr("Saving…") : tr("Save order")}</Button></div>
    </form>
  );
}
