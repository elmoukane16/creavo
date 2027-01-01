import type { Order } from "../commerce/types.ts";
import type { CrmCustomer } from "./types.ts";

export const SEGMENTS = [
  { id: "all", label: "Everyone" },
  { id: "new", label: "New" },
  { id: "returning", label: "Returning" },
  { id: "multiple", label: "Several orders" },
  { id: "delivered", label: "Received a delivery" },
  { id: "risk", label: "Never delivered" },
  { id: "none", label: "No order yet" },
  { id: "due", label: "Follow-up due" },
] as const;
export type Segment = (typeof SEGMENTS)[number]["id"];

export interface Money { currency: string; total: number }

export interface CustomerStats {
  orders: Order[]; // newest first
  delivered: number;
  cancelled: number;
  /** Sent back: the delivery did not succeed. */
  failed: number;
  /** Money actually received, per currency. Currencies are never added together. */
  paid: Money[];
  /** Everything ordered and not cancelled, returned or refunded, paid or not. */
  ordered: Money[];
  /** On how many different days they ordered. */
  days: number;
  lastOrderOn: string | null;
}

/** The same key the database uses: the digits of the phone number. */
export const phoneKey = (phone: string) => phone.replace(/\D/g, "");

/** Orders grouped the way the database links them to customers. Orders left with an e-mail address are skipped. */
export function ordersByPhone(orders: Order[]) {
  const groups = new Map<string, Order[]>();
  for (const order of orders) {
    const key = phoneKey(order.customerContact);
    if (key.length < 6 || order.customerContact.includes("@")) continue;
    const group = groups.get(key);
    if (group) group.push(order); else groups.set(key, [order]);
  }
  return groups;
}

export function statsFor(own: Order[]): CustomerStats {
  const orders = [...own].sort((a, b) => b.orderedOn.localeCompare(a.orderedOn));
  const sum = (counts: (o: Order) => boolean): Money[] => {
    const totals = new Map<string, number>();
    for (const o of orders) if (counts(o)) totals.set(o.currency, (totals.get(o.currency) ?? 0) + o.total);
    return [...totals].map(([currency, total]) => ({ currency, total }));
  };
  return {
    orders,
    delivered: orders.filter((o) => o.status === "delivered").length,
    cancelled: orders.filter((o) => o.status === "cancelled").length,
    failed: orders.filter((o) => o.status === "returned").length,
    paid: sum((o) => o.payment === "paid"),
    ordered: sum((o) => !["cancelled", "returned", "refunded"].includes(o.status) && o.payment !== "refunded"),
    days: new Set(orders.map((o) => o.orderedOn)).size,
    lastOrderOn: orders[0]?.orderedOn ?? null,
  };
}

export interface CustomerRow { customer: CrmCustomer; stats: CustomerStats }

export function joinCustomers(customers: CrmCustomer[], orders: Order[]): CustomerRow[] {
  const groups = ordersByPhone(orders);
  return customers.map((customer) => ({ customer, stats: statsFor(groups.get(phoneKey(customer.phone)) ?? []) }));
}

export function inSegment({ customer, stats }: CustomerRow, segment: Segment, today: string) {
  switch (segment) {
    case "new": return stats.days === 1;
    case "returning": return stats.days >= 2;
    case "multiple": return stats.orders.length >= 2;
    case "delivered": return stats.delivered > 0;
    case "risk": return stats.delivered === 0 && stats.cancelled + stats.failed > 0;
    case "none": return stats.orders.length === 0;
    case "due": return !!customer.followUpOn && customer.followUpOn <= today;
    default: return true;
  }
}

export function filterCustomers(rows: CustomerRow[], filter: { q: string; segment: Segment; tag: string }, today: string) {
  const q = filter.q.trim().toLowerCase();
  const digits = /^[0-9+() .-]+$/.test(q) ? phoneKey(q) : "";
  return rows.filter((row) => {
    const c = row.customer;
    return inSegment(row, filter.segment, today)
      && (!filter.tag || c.tags.includes(filter.tag))
      && (!q || `${c.name} ${c.phone} ${c.email} ${c.city} ${c.tags.join(" ")}`.toLowerCase().includes(q)
        || (digits.length >= 4 && phoneKey(c.phone).includes(digits)));
  });
}

export function customerTotals(rows: CustomerRow[], today: string) {
  const count = (segment: Segment) => rows.filter((row) => inSegment(row, segment, today)).length;
  return {
    total: rows.length, new: count("new"), returning: count("returning"), multiple: count("multiple"), due: count("due"),
    orders: rows.reduce((n, r) => n + r.stats.orders.length, 0),
  };
}

/** "New" bought on one day only; "returning" came back on another day. Two orders on the same day are still a first visit. */
export const customerStatus = (stats: CustomerStats) => (stats.days === 0 ? "none" : stats.days === 1 ? "new" : "returning");

export const SORTS = ["recent", "added", "orders", "spent", "name"] as const;
export type CustomerSort = (typeof SORTS)[number];

/** Sorting by money compares the currency used most; amounts in other currencies cannot be ranked against it and follow. */
export function sortCustomers(rows: CustomerRow[], sort: CustomerSort): CustomerRow[] {
  const uses = new Map<string, number>();
  for (const r of rows) for (const m of r.stats.paid) uses.set(m.currency, (uses.get(m.currency) ?? 0) + 1);
  const main = [...uses].sort((a, b) => b[1] - a[1])[0]?.[0];
  const spent = (r: CustomerRow) => r.stats.paid.find((m) => m.currency === main)?.total ?? (r.stats.paid.length ? 0 : -1);
  const name = (a: CustomerRow, b: CustomerRow) => a.customer.name.localeCompare(b.customer.name);
  const by: Record<CustomerSort, (a: CustomerRow, b: CustomerRow) => number> = {
    recent: (a, b) => (b.stats.lastOrderOn ?? "").localeCompare(a.stats.lastOrderOn ?? "") || b.customer.createdAt.localeCompare(a.customer.createdAt),
    added: (a, b) => b.customer.createdAt.localeCompare(a.customer.createdAt),
    orders: (a, b) => b.stats.orders.length - a.stats.orders.length || name(a, b),
    spent: (a, b) => spent(b) - spent(a) || name(a, b),
    name,
  };
  return [...rows].sort(by[sort]);
}

/** A wa.me link, only when the number carries its country code; a local number would open the wrong chat. */
export function whatsappLink(phone: string) {
  const trimmed = phone.trim();
  if (!trimmed.startsWith("+") && !trimmed.startsWith("00")) return null;
  const digits = phoneKey(trimmed).replace(/^00/, "");
  return digits.length >= 8 ? `https://wa.me/${digits}` : null;
}

/** "VIP" and "vip" are one tag; the first spelling is kept. */
export const parseTags = (text: string) => {
  const tags = new Map<string, string>();
  for (const tag of text.split(/[,;|]/).map((t) => t.trim().slice(0, 30)).filter(Boolean)) if (!tags.has(tag.toLowerCase())) tags.set(tag.toLowerCase(), tag);
  return [...tags.values()].slice(0, 12);
};
