"use client";

import * as React from "react";
import { Check, Phone, X } from "lucide-react";
import { currentLocale } from "@/lib/language-store";
import { useT, type Translate } from "@/lib/i18n/use-t";
import { ReviewLinkButton } from "@/components/reviews/review-link-button";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";
import { StatusBadge } from "@/components/shared/status-badge";
import { dialable, NEXT_STEP, paymentEffect } from "@/lib/commerce/calling";
import { formatMoney } from "@/lib/commerce/money";
import { addOrderEvent, listOrderEvents, listOrderItems, setOrderStatus } from "@/lib/commerce/repository";
import { ORDER_FLAGS, ORDER_STATUSES, type Order, type OrderEvent, type OrderItem, type OrderStatus } from "@/lib/commerce/types";
import { cn, formatDate } from "@/lib/utils";

const capital = (s: string) => s[0].toUpperCase() + s.slice(1);

/** A note is the merchant's own words and is never translated. */
const describe = (e: OrderEvent, tr: Translate) =>
  e.kind === "created" ? tr("Order received") : e.kind === "status" ? tr("Status changed to {x}", { x: tr(capital(e.detail)) }) : e.kind === "call" ? tr("Phone call: {detail}", { detail: tr(e.detail) }) : e.detail;

const big = "min-h-12 w-full";
const primary = "bg-accent bg-(image:--primary) text-on-accent hover:brightness-110";
const quiet = "min-h-11 text-[13px] text-muted underline underline-offset-4 hover:text-ink";

export function OrderDetails({ order, storeName, otherOrders, mixed, next, focusTitle, onChanged, onTried, onNext, onClose, onEdit, onDelete }: {
  order: Order; storeName: string; otherOrders: number; mixed: boolean;
  /** The next buyer to call, if any. */
  next: Order | null;
  /** Moves the keyboard to this order when it opens. */
  focusTitle: boolean;
  onChanged: () => Promise<void>; onTried: () => void; onNext: () => void; onClose: () => void; onEdit: () => void; onDelete: () => void;
}) {
  const tr = useT();
  const [events, setEvents] = React.useState<OrderEvent[] | null>(null);
  const [note, setNote] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState("");
  const [done, setDone] = React.useState("");
  const [called, setCalled] = React.useState(false);
  const [cancelling, setCancelling] = React.useState(false);
  // What was just saved counts at once, even if reloading the list fails, so nothing can be recorded twice.
  const [saved, setSaved] = React.useState<OrderStatus | null>(null);
  const [picked, setPicked] = React.useState<OrderStatus | null>(null);
  const lock = React.useRef(false);
  const logged = React.useRef("");
  const title = React.useRef<HTMLHeadingElement>(null);
  const status = saved ?? order.status;

  React.useEffect(() => { setSaved(null); setPicked(null); }, [order.status]);
  React.useEffect(() => { if (focusTitle) title.current?.focus({ preventScroll: true }); }, [focusTitle]);

  const load = React.useCallback(async () => {
    try { setEvents(await listOrderEvents(order.id)); } catch (e) { setError(e instanceof Error ? e.message : "Could not load."); }
  }, [order.id]);
  React.useEffect(() => { void load(); }, [load]);

  const fromShop = order.channel === "store";
  const [lines, setLines] = React.useState<OrderItem[] | null>(null);
  const [linesError, setLinesError] = React.useState("");
  const loadLines = React.useCallback(async () => {
    if (!fromShop) return;
    setLinesError("");
    try { setLines(await listOrderItems(order.id)); } catch (e) { setLinesError(e instanceof Error ? e.message : "Could not load."); }
  }, [fromShop, order.id]);
  React.useEffect(() => { void loadLines(); }, [loadLines]);
  const linesTotal = lines?.reduce((sum, l) => sum + Math.round((l.lineTotal ?? l.unitPrice * l.quantity) * 100), Math.round((order.deliveryFee ?? 0) * 100));

  /** One action at a time: a second tap while the first is being saved does nothing. */
  async function run(action: () => Promise<unknown>, message: string) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    setDone("");
    try {
      await action();
      setDone(message);
      await Promise.all([load(), onChanged()]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "That did not work.");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  const change = (to: OrderStatus) => void run(async () => {
    await setOrderStatus(order.id, to);
    setSaved(to);
    setPicked(null);
  }, tr("Status changed to {x}.", { x: tr(capital(to)) }));

  const call = (result: string, to: OrderStatus | null, message: string) => void run(async () => {
    // If only the status failed last time, the call is already in the history.
    if (logged.current !== result) await addOrderEvent(order.id, "call", result);
    logged.current = result;
    if (to) {
      try { await setOrderStatus(order.id, to); } catch { throw new Error("The call is noted, but the status was not saved. Please try again."); }
      setSaved(to);
    }
    logged.current = "";
    setCancelling(false);
    setCalled(true);
    if (!to) onTried();
  }, message);

  const phone = dialable(order.customerContact);
  const step = NEXT_STEP[status];
  const callLink = (className: string) => phone && (
    <Button asChild variant="outline" className={cn(big, "text-[15px] tabular-nums", className)}><a href={`tel:${phone}`}><Phone /> {tr("Call")} {order.customerContact}</a></Button>
  );
  const nextButton = next && <Button variant="outline" className={cn(big, "whitespace-normal", called && cn("border-accent", primary))} disabled={busy} onClick={onNext}><Phone /> {tr("Next to call:")} {next.customerName}</Button>;

  return (
    <div className="text-sm">
      <header className="sticky top-0 z-10 flex items-start gap-3 border-b border-line bg-surface py-4 pr-3 pl-[18px]">
        <div className="min-w-0 flex-1">
          <h2 ref={title} tabIndex={-1} className="text-[17px] leading-snug font-semibold tracking-tight break-words outline-none">{order.customerName}</h2>
          <p className="text-[13px] break-words text-muted">{[order.reference, formatDate(`${order.orderedOn}T12:00:00`)].filter(Boolean).join(", ")}</p>
        </div>
        <span className="mt-1"><StatusBadge status={status} /></span>
        <button type="button" onClick={onClose} aria-label={tr("Close order")} className="-mt-1.5 grid size-11 shrink-0 place-items-center rounded-field transition-colors hover:bg-cream/50"><X className="size-[18px]" /></button>
      </header>

      <div className="space-y-4 px-[18px] pt-4 pb-5">
        {!!order.flags?.length && <p role="note" className="rounded-field bg-cream px-3 py-2.5 font-medium text-ink">{tr("Check by phone before shipping: {x}.", { x: order.flags.map((f) => tr(ORDER_FLAGS[f] ?? f)).join(", ") })}</p>}

        <div role="status" className="empty:mb-0">{done && <p className="flex items-start gap-2 rounded-field bg-success-soft px-3 py-2.5 font-medium text-success"><Check className="mt-0.5 size-4 shrink-0" />{done}</p>}</div>
        {error && <p role="alert" className="rounded-field bg-danger-soft px-3 py-2.5 font-medium text-danger">{tr(error)}</p>}

        {status === "pending" ? (
          <section aria-label={tr("Confirm by phone")} className="space-y-2">
            {callLink(cn("border-accent", primary)) || <p className="rounded-field bg-canvas px-3 py-2.5">{order.customerContact ? tr("No phone number to dial: {customerContact}", { customerContact: order.customerContact }) : tr("No phone number was given.")}</p>}
            {cancelling ? (
              <div className="rounded-field border border-line p-3">
                <p className="font-medium">{tr("Cancel this order?")}</p>
                <div className="mt-2.5 grid grid-cols-2 gap-2">
                  <Button className="min-h-11" disabled={busy} onClick={() => call("customer cancelled", "cancelled", "Order cancelled.")}>{tr("Yes, cancel it")}</Button>
                  <Button variant="outline" className="min-h-11" disabled={busy} autoFocus onClick={() => setCancelling(false)}>{tr("Keep it")}</Button>
                </div>
              </div>
            ) : (
              <>
                <p className="pt-1 text-[13px] text-muted">{tr("What did the buyer say?")}</p>
                <div className="grid grid-cols-3 gap-2 [&>button]:min-h-11 [&>button]:gap-1.5 [&>button]:px-1.5 [&>button]:text-[13px]">
                  <Button variant="outline" disabled={busy} onClick={() => call("customer confirmed", "confirmed", "Order confirmed.")}><Check className="text-success" /> {tr("Confirmed")}</Button>
                  <Button variant="outline" disabled={busy} onClick={() => call("no answer", null, "No answer noted. The order is still pending.")}>{tr("No answer")}</Button>
                  <Button variant="outline" disabled={busy} onClick={() => setCancelling(true)}>{tr("Cancelled")}</Button>
                </div>
              </>
            )}
            {called && nextButton}
          </section>
        ) : (
          <section aria-label={tr("Next step")} className="space-y-2">
            {called && nextButton}
            {called && !next && <p className="text-muted">{tr("Nobody else is waiting for a call.")}</p>}
            {step && (
              <div>
                <Button variant="outline" className={cn(big, !(called && next) && cn("border-accent", primary))} disabled={busy} onClick={() => change(step.status)}>{tr(step.label)}</Button>
                {paymentEffect(step.status) && <p className="mt-1 text-center text-[13px] text-muted">{paymentEffect(step.status)}</p>}
              </div>
            )}
            {callLink("")}
          </section>
        )}

        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 border-t border-line pt-4 [&_dd]:break-words [&_dt]:text-[13px] [&_dt]:text-muted">
          <div className="col-span-2"><dt>{tr("Deliver to")}</dt><dd>{[order.address, order.city].filter(Boolean).join(", ") || tr("No address")}</dd></div>
          {order.note && <div className="col-span-2"><dt>{tr("Customer’s note")}</dt><dd>{order.note}</dd></div>}
          {fromShop ? (
            <div className="col-span-2">
              <dt>{tr("Products ({items})", { items: order.items })}</dt>
              <dd>
                {linesError ? <span role="alert" className="flex flex-wrap items-center gap-2 text-danger">{tr(linesError)} <Button size="sm" variant="outline" onClick={() => void loadLines()}>{tr("Try again")}</Button></span>
                  : !lines ? tr("Loading…")
                  : <ul className="mt-1 space-y-1.5">{lines.map((l) => <li key={l.id} className="flex justify-between gap-4"><span className="min-w-0"><strong>{l.quantity} ×</strong> {l.name}</span><span className="shrink-0 tabular-nums">{formatMoney(l.lineTotal ?? l.unitPrice * l.quantity, order.currency, mixed)}</span></li>)}{!!order.deliveryFee && <li className="flex justify-between gap-4"><span>{tr("Delivery")}</span><span className="shrink-0 tabular-nums">{formatMoney(order.deliveryFee, order.currency, mixed)}</span></li>}</ul>}
                {linesTotal !== undefined && linesTotal !== Math.round(order.total * 100) && <p className="mt-1.5 text-[13px] text-muted">{tr("Products add up to {x}. You changed the total.", { x: formatMoney(linesTotal / 100, order.currency, mixed) })}</p>}
              </dd>
            </div>
          ) : <>
            <div><dt>{tr("Product")}</dt><dd>{order.productName || "—"}</dd></div>
            <div><dt>{tr("Quantity")}</dt><dd>{order.items}</dd></div>
          </>}
          {status === "delivered" && order.source === "checkout" && <ReviewLinkButton orderId={order.id} />}
          {order.source === "checkout" && <div><dt>{tr("Ordered from")}</dt><dd>{fromShop && !order.pageId ? tr("Online shop") : tr("Landing page")}</dd></div>}
          <div><dt>{tr("Total")}</dt><dd className="font-semibold tabular-nums">{formatMoney(order.total, order.currency, mixed)}</dd></div>
          <div><dt>{tr("Payment")}</dt><dd>{tr(capital(order.payment))}</dd></div>
          <div><dt>{tr("Store")}</dt><dd>{storeName}</dd></div>
          <div className="col-span-2"><dt>{tr("Contact")}</dt><dd>{order.customerContact || "—"}</dd></div>
        </dl>
        {otherOrders > 0 && <p className="text-muted">{otherOrders === 1 ? tr("1 other order from this number.") : tr("{n} other orders from this number.", { n: otherOrders })}</p>}

        <section className="border-t border-line pt-4">
          <Label htmlFor="detail-status">{tr("Status")}</Label>
          <Select id="detail-status" value={picked ?? status} disabled={busy} onChange={(e) => setPicked(e.target.value as OrderStatus)}>
            {ORDER_STATUSES.map((s) => <option key={s} value={s}>{tr(capital(s))}</option>)}
          </Select>
          {picked && picked !== status && (
            <div className="mt-2">
              {paymentEffect(picked) && <p className="mb-2 text-[13px] text-muted">{tr(paymentEffect(picked))}</p>}
              <div className="grid grid-cols-2 gap-2">
                <Button className="min-h-11 whitespace-normal" disabled={busy} onClick={() => change(picked)}>{tr("Change to {picked}", { picked: tr(capital(picked)) })}</Button>
                <Button variant="outline" className="min-h-11" disabled={busy} onClick={() => setPicked(null)}>{tr("Keep {status}", { status: tr(capital(status)) })}</Button>
              </div>
            </div>
          )}
        </section>

        <section className="border-t border-line pt-4">
          <h3 className="mb-2 font-semibold">{tr("History")}</h3>
          {events === null ? <p className="text-muted">{tr("Loading…")}</p> : events.length === 0 ? <p className="text-muted">{tr("No history recorded.")}</p> : (
            <ul className="space-y-2">
              {events.map((e) => (
                <li key={e.id} className="relative pl-4">
                  <span aria-hidden className="absolute top-[7px] left-0.5 size-1.5 rounded-full bg-mist" />
                  <p className="break-words whitespace-pre-wrap">{describe(e, tr)}</p>
                  <p className="text-[13px] text-muted">{new Date(e.createdAt).toLocaleString(currentLocale(), { dateStyle: "medium", timeStyle: "short" })}</p>
                </li>
              ))}
            </ul>
          )}
          <form className="mt-3" onSubmit={(e) => { e.preventDefault(); const text = note.trim(); if (text) void run(async () => { await addOrderEvent(order.id, "note", text); setNote(""); }, "Note added."); }}>
            <Label htmlFor="internal-note">{tr("Internal note (only you see it)")}</Label>
            <div className="flex gap-2">
              <Input id="internal-note" value={note} maxLength={1000} onChange={(e) => setNote(e.target.value)} className="h-11" />
              <Button type="submit" variant="outline" className="h-11" disabled={busy || !note.trim()}>{tr("Add")}</Button>
            </div>
          </form>
        </section>

        <div className="flex gap-6 border-t border-line pt-1">
          <button type="button" className={quiet} disabled={busy} onClick={onEdit}>{tr("Edit order")}</button>
          <button type="button" className={quiet} disabled={busy} onClick={onDelete}>{tr("Delete order")}</button>
        </div>
      </div>
    </div>
  );
}
