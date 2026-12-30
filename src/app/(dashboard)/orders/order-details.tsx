"use client";

import * as React from "react";
import { Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { StatusBadge } from "@/components/shared/status-badge";
import { addOrderEvent, listOrderEvents, setOrderStatus } from "@/lib/commerce/repository";
import { ORDER_FLAGS, ORDER_STATUSES, type Order, type OrderEvent, type OrderStatus } from "@/lib/commerce/types";
import { formatCurrency, formatDate } from "@/lib/utils";

const capital = (s: string) => s[0].toUpperCase() + s.slice(1);

const describe = (e: OrderEvent) =>
  e.kind === "created" ? "Order received" : e.kind === "status" ? `Status changed to ${capital(e.detail)}` : e.kind === "call" ? `Phone call: ${e.detail}` : e.detail;

export function OrderDetails({ order, storeName, otherOrders, onChanged }: {
  order: Order; storeName: string; otherOrders: number; onChanged: () => Promise<void>;
}) {
  const [events, setEvents] = React.useState<OrderEvent[] | null>(null);
  const [note, setNote] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState("");

  const load = React.useCallback(async () => {
    try { setEvents(await listOrderEvents(order.id)); } catch (e) { setError(e instanceof Error ? e.message : "Could not load."); }
  }, [order.id]);
  React.useEffect(() => { void load(); }, [load]);

  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    setError("");
    try {
      await action();
      await Promise.all([load(), onChanged()]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "That did not work.");
    }
    setBusy(false);
  }

  const call = (result: string, status?: OrderStatus) => void run(async () => {
    await addOrderEvent(order.id, "call", result);
    if (status) await setOrderStatus(order.id, status);
  });
  const phone = order.customerContact.replace(/[^0-9+]/g, "");
  const facts: [string, React.ReactNode][] = [
    ["Product", order.productName || "—"], ["Quantity", order.items], ["Total", <strong key="t">{formatCurrency(order.total, order.currency)}</strong>],
    ["Store", storeName], ["Date", formatDate(order.orderedOn)], ["Payment", <StatusBadge key="p" status={order.payment} />],
  ];

  return (
    <div className="space-y-5 text-sm">
      {!!order.flags?.length && <p role="note" className="rounded-lg bg-accent-soft p-3 text-accent-ink">Check by phone before shipping: {order.flags.map((f) => ORDER_FLAGS[f] ?? f).join(", ")}.</p>}

      <section>
        <h3 className="mb-2 font-semibold">Customer</h3>
        <p className="font-medium">{order.customerName}</p>
        <p className="break-words">{order.customerContact}</p>
        <p className="break-words text-muted">{[order.city, order.address].filter(Boolean).join(", ") || "No address"}</p>
        {order.note && <p className="mt-1 break-words">Customer&rsquo;s note: {order.note}</p>}
        {otherOrders > 0 && <p className="mt-1 text-muted">{otherOrders} other {otherOrders === 1 ? "order" : "orders"} from this number.</p>}
        {phone.length >= 6 && <Button asChild variant="outline" className="mt-3 w-full sm:w-auto"><a href={`tel:${phone}`}><Phone /> Call customer</a></Button>}
      </section>

      <dl className="grid grid-cols-2 gap-3 border-t border-line pt-4 sm:grid-cols-3">
        {facts.map(([label, value]) => <div key={label}><dt className="text-xs text-muted">{label}</dt><dd className="break-words">{value}</dd></div>)}
      </dl>

      <section className="border-t border-line pt-4">
        {order.status === "pending" && (
          <div className="mb-4">
            <h3 className="mb-2 font-semibold">Confirm by phone</h3>
            <div className="grid gap-2 sm:grid-cols-3">
              <Button disabled={busy} onClick={() => call("customer confirmed", "confirmed")}>Confirmed</Button>
              <Button variant="outline" disabled={busy} onClick={() => call("no answer")}>No answer</Button>
              <Button variant="outline" disabled={busy} onClick={() => call("customer cancelled", "cancelled")}>Cancelled</Button>
            </div>
          </div>
        )}
        <Label htmlFor="detail-status">Status</Label>
        <Select id="detail-status" value={order.status} disabled={busy} onChange={(e) => void run(() => setOrderStatus(order.id, e.target.value as OrderStatus))}>
          {ORDER_STATUSES.map((s) => <option key={s} value={s}>{capital(s)}</option>)}
        </Select>
      </section>

      <form className="border-t border-line pt-4" onSubmit={(e) => { e.preventDefault(); const text = note.trim(); if (text) void run(async () => { await addOrderEvent(order.id, "note", text); setNote(""); }); }}>
        <Label htmlFor="internal-note">Internal note (only you see it)</Label>
        <Textarea id="internal-note" value={note} maxLength={1000} onChange={(e) => setNote(e.target.value)} />
        <Button type="submit" variant="outline" className="mt-2 w-full sm:w-auto" disabled={busy || !note.trim()}>Add note</Button>
      </form>

      {error && <p role="alert" className="text-accent-ink">{error}</p>}

      <section className="border-t border-line pt-4">
        <h3 className="mb-2 font-semibold">History</h3>
        {events === null ? <p className="text-muted">Loading…</p> : events.length === 0 ? <p className="text-muted">No history recorded.</p> : (
          <ul className="space-y-2">
            {events.map((e) => (
              <li key={e.id}>
                <p className="whitespace-pre-wrap break-words">{describe(e)}</p>
                <p className="text-xs text-muted">{new Date(e.createdAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
