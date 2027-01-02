/** Sales figures worked out from saved orders only. Amounts in different currencies are never added together. */
import type { Order, OrderItem } from "../commerce/types.ts";
import { shiftDay } from "../dashboard/series.ts";

export type Channel = "shop" | "landing-page" | "manual";
export const CHANNELS: { id: Channel; label: string }[] = [
  { id: "shop", label: "Online shop" }, { id: "landing-page", label: "Landing page" }, { id: "manual", label: "Added by hand" },
];
/** An order from a deleted landing page has no page any more, but it still came through a checkout. */
export const channelOf = (o: Pick<Order, "channel" | "source">): Channel => (o.channel === "store" ? "shop" : o.source === "checkout" ? "landing-page" : "manual");

export type OrderLine = Pick<OrderItem, "productId" | "name" | "unitPrice" | "quantity" | "lineTotal"> & { orderId: string };
/** What an order needs to be placed in a country and with a product. */
export interface Sources { products: { id: string; name: string; targetCountry: string }[]; pages: { id: string; productId: string }[]; lines: OrderLine[] }
export interface Filter { from: string; to: string; country: string; channel: string; storeId: string }
export const NO_COUNTRY = "Not known";

interface Sold { /** Empty for an order written by hand or whose product is gone. */ productId: string; name: string; quantity: number; amount: number }
export interface Sale { order: Order; channel: Channel; country: string; items: Sold[] }

/**
 * Joins each order with its products. The country is the one its first known product is sold in: buyers give a city,
 * not a country, so an order without a known product has none rather than a guessed one.
 */
export function toSales(orders: Order[], { products, pages, lines }: Sources): Sale[] {
  const product = new Map(products.map((p) => [p.id, p]));
  const page = new Map(pages.map((p) => [p.id, p.productId]));
  // An order written by hand has a name only. When it is the name of exactly one product, it is an order for that product.
  const named = Map.groupBy(products, (p) => p.name.trim().toLowerCase());
  const idOf = (name: string) => { const found = named.get(name.trim().toLowerCase()); return found?.length === 1 ? found[0].id : ""; };
  const byOrder = Map.groupBy(lines, (l) => l.orderId);
  return orders.map((order) => {
    const own = byOrder.get(order.id);
    const pageProduct = (order.pageId && page.get(order.pageId)) || idOf(order.productName ?? "");
    const items: Sold[] = own?.map((l) => ({ productId: l.productId || idOf(l.name), name: (l.productId && product.get(l.productId)?.name) || l.name, quantity: l.quantity, amount: l.lineTotal ?? l.unitPrice * l.quantity }))
      ?? [{ productId: pageProduct, name: product.get(pageProduct)?.name || order.productName || "", quantity: order.items, amount: order.total }];
    const country = items.map((i) => product.get(i.productId)?.targetCountry).find(Boolean) ?? NO_COUNTRY;
    return { order, channel: channelOf(order), country, items };
  });
}

export const filterSales = (sales: Sale[], f: Filter) => sales.filter(({ order: o, channel, country }) =>
  (!f.from || o.orderedOn >= f.from) && (!f.to || o.orderedOn <= f.to) && (!f.country || country === f.country)
  && (!f.channel || channel === f.channel) && (!f.storeId || o.storeId === f.storeId));

export interface Money { currency: string; amount: number }
const addMoney = (list: Money[], currency: string, amount: number) => {
  const entry = list.find((m) => m.currency === currency);
  if (entry) entry.amount += amount; else list.push({ currency, amount });
};
const sorted = (list: Money[]) => list.sort((a, b) => a.currency.localeCompare(b.currency));

const DELIVERED = ["delivered", "refunded"];
const LOST = ["returned", "cancelled"];
const count = (sales: Sale[], statuses: string[]) => sales.filter((s) => statuses.includes(s.order.status)).length;

export interface Totals {
  orders: number; delivered: number; returned: number; cancelled: number; open: number;
  /** Delivered out of the orders that are finished. Null until one is. */
  deliveryRate: number | null;
  /** Confirmed or further, out of the orders that are no longer waiting. Null until one is. */
  confirmationRate: number | null;
  /** Money received: orders marked paid. */
  paid: Money[];
  /** Total of every order that was not cancelled, returned or refunded, paid or not. */
  expected: Money[];
  /** Average order, over the same orders as `expected`. */
  average: Money[];
  customers: number; returningCustomers: number;
}

const phone = (o: Order) => o.customerContact.replace(/\D/g, "");

export function totalsOf(sales: Sale[]): Totals {
  const paid: Money[] = [], expected: Money[] = [];
  const counted = new Map<string, number>();
  const buyers = new Map<string, number>();
  for (const { order: o } of sales) {
    if (o.payment === "paid") addMoney(paid, o.currency, o.total);
    if (![...LOST, "refunded"].includes(o.status) && o.payment !== "refunded") {
      addMoney(expected, o.currency, o.total);
      counted.set(o.currency, (counted.get(o.currency) ?? 0) + 1);
    }
    const key = phone(o);
    if (key.length >= 6) buyers.set(key, (buyers.get(key) ?? 0) + 1);
  }
  const delivered = count(sales, DELIVERED), returned = count(sales, ["returned"]), cancelled = count(sales, ["cancelled"]);
  const waiting = count(sales, ["pending"]);
  const finished = delivered + returned + cancelled, answered = sales.length - waiting;
  return {
    orders: sales.length, delivered, returned, cancelled, open: sales.length - finished,
    deliveryRate: finished ? delivered / finished : null, confirmationRate: answered ? (answered - cancelled) / answered : null,
    paid: sorted(paid), expected: sorted(expected),
    average: sorted(expected.map((m) => ({ currency: m.currency, amount: m.amount / counted.get(m.currency)! }))),
    customers: buyers.size, returningCustomers: [...buyers.values()].filter((n) => n > 1).length,
  };
}

export interface Group { key: string; label: string; orders: number; units: number; delivered: number; deliveryRate: number | null; expected: Money[] }

/** One row per product, country or channel, with the most orders first. An order with two products counts for both. */
export function groupSales(sales: Sale[], by: "product" | "country" | "channel" | "city"): Group[] {
  const groups = new Map<string, Group & { finished: number }>();
  for (const { order: o, country, channel, items } of sales) {
    const parts = by === "product" ? items.map((i) => ({ key: i.productId || `name:${i.name.toLowerCase()}`, label: i.name || "Product not given", units: i.quantity, amount: i.amount }))
      : [{ ...(by === "country" ? { key: country, label: country } : by === "channel" ? { key: channel, label: CHANNELS.find((c) => c.id === channel)!.label }
        : { key: o.city.trim().toLowerCase(), label: o.city.trim() || "City not given" }), units: o.items, amount: o.total }];
    const seen = new Set<string>();
    for (const p of parts) {
      const g = groups.get(p.key) ?? { key: p.key, label: p.label, orders: 0, units: 0, delivered: 0, finished: 0, deliveryRate: null, expected: [] };
      groups.set(p.key, g);
      g.units += p.units;
      if (!LOST.includes(o.status) && o.status !== "refunded" && o.payment !== "refunded") addMoney(g.expected, o.currency, p.amount);
      if (seen.has(p.key)) continue; // two variants of one product are one order for it
      seen.add(p.key);
      g.orders++;
      if (DELIVERED.includes(o.status)) g.delivered++;
      if (DELIVERED.includes(o.status) || LOST.includes(o.status)) g.finished++;
    }
  }
  return [...groups.values()].map(({ finished, ...g }) => ({ ...g, deliveryRate: finished ? g.delivered / finished : null, expected: sorted(g.expected) }))
    .sort((a, b) => b.orders - a.orders || a.label.localeCompare(b.label));
}

export const PERIODS = [{ days: 7, label: "Last 7 days" }, { days: 30, label: "Last 30 days" }, { days: 90, label: "Last 90 days" }, { days: 0, label: "All time" }] as const;
export const periodOf = (days: number, today: string) => (days ? { from: shiftDay(today, 1 - days), to: today } : { from: "", to: "" });

/** Orders per day, or per week when there are more than 31 days. Empty days stay, so a quiet week is visible. */
export function ordersOverTime(sales: Sale[], from: string, to: string) {
  const days = sales.map((s) => s.order.orderedOn).sort();
  const first = from || days[0], last = to || days.at(-1);
  if (!first || !last) return [];
  const span = Math.round((Date.parse(last) - Date.parse(first)) / 86_400_000) + 1;
  const step = span <= 31 ? 1 : span <= 190 ? 7 : 30;
  const buckets: { from: string; to: string; value: number }[] = [];
  for (let end = last; end >= first; end = shiftDay(end, -step)) { const start = shiftDay(end, 1 - step); buckets.unshift({ from: start < first ? first : start, to: end, value: 0 }); }
  for (const d of days) { const b = buckets.find((x) => d >= x.from && d <= x.to); if (b) b.value++; }
  return buckets;
}
