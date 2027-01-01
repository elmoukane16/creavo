"use client";

import { Phone } from "lucide-react";
import { useT } from "@/lib/i18n/use-t";
import { StatusBadge } from "@/components/shared/status-badge";
import { dialable } from "@/lib/commerce/calling";
import { formatMoney } from "@/lib/commerce/money";
import { needsCheck } from "@/lib/commerce/summary";
import type { Order } from "@/lib/commerce/types";
import { cn, formatDate } from "@/lib/utils";
import { orderItems } from "@/lib/i18n/order-items";

export function OrderList({ orders, selectedId, mixed, onOpen }: { orders: Order[]; selectedId: string | null; mixed: boolean; onOpen: (order: Order) => void }) {
  const tr = useT();
  return (
    <ul>
      {orders.map((o) => {
        const phone = o.status === "pending" ? dialable(o.customerContact) : "";
        const selected = o.id === selectedId;
        const unread = o.source === "checkout" && !o.seenAt;
        return (
          <li key={o.id} className={cn("relative flex items-center border-t border-line transition-colors", selected ? "bg-accent-soft" : "hover:bg-cream/50")}>
            {selected && <span aria-hidden className="absolute inset-y-0 left-0 w-[3px] bg-accent" />}
            <button
              type="button" onClick={() => onOpen(o)} aria-current={selected || undefined} data-order={o.id}
              className="grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 py-3 pr-1.5 pl-4 text-left text-sm sm:grid-cols-[minmax(0,1.3fr)_minmax(0,1.2fr)_minmax(110px,auto)_104px] sm:gap-x-3.5 sm:pl-[18px]"
            >
              <span className="min-w-0">
                <span className="block truncate font-semibold">
                  {unread && <><span aria-hidden className="mr-2 inline-block size-2 rounded-full bg-accent align-[1px]" /><span className="sr-only">{tr("New.")} </span></>}
                  {o.customerName}
                </span>
                <span className="block truncate text-[13px] text-muted">{[o.city, formatDate(`${o.orderedOn}T12:00:00`)].filter(Boolean).join(", ")}</span>
              </span>
              <span className="col-start-1 row-start-2 min-w-0 text-[13px] text-muted sm:col-start-auto sm:row-start-auto sm:text-sm sm:text-ink">
                <span className="block truncate">{orderItems(tr, o.productName ?? "") || tr("No product name")}{o.items > 1 && (o.channel === "store" ? tr(" ({items} items)", { items: o.items }) : ` × ${o.items}`)}</span>
                <span className="hidden truncate text-[13px] text-muted sm:block">{o.reference || tr("No order number")}</span>
              </span>
              <span className="text-right tabular-nums">
                <span className="block font-semibold whitespace-nowrap">{formatMoney(o.total, o.currency, mixed)}</span>
                <span className="hidden text-[13px] text-muted sm:block">{tr(o.payment[0].toUpperCase() + o.payment.slice(1))}</span>
              </span>
              <span className="text-right sm:text-left">
                <StatusBadge status={o.status} />
                {needsCheck(o) && <span className="block text-[13px] font-semibold text-accent-ink">{tr("Check first")}</span>}
              </span>
            </button>
            {/* Dials only when pressed, and opens the order so the answer can be recorded. */}
            {phone ? (
              <a href={`tel:${phone}`} onClick={() => onOpen(o)} aria-label={tr("Call {customerName}", { customerName: o.customerName })} className="mr-2.5 grid size-11 shrink-0 place-items-center rounded-field border border-line bg-surface text-accent-ink transition-colors hover:border-accent">
                <Phone className="size-[18px]" />
              </a>
            ) : <span aria-hidden className="w-2.5 shrink-0 sm:w-[54px]" />}
          </li>
        );
      })}
    </ul>
  );
}
