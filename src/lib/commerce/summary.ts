import type { Order, OrderStatus, Store } from "./types";

export interface OrderFilter {
  q: string;
  /** "new": still to confirm. "suspicious": still to confirm and marked by the checkout. */
  status: "all" | "new" | "suspicious" | OrderStatus;
  storeId: string;
  from: string; // yyyy-mm-dd or ""
  to: string;
}

export const needsCheck = (o: Order) => o.status === "pending" && !!o.flags?.length;

export function filterOrders(orders: Order[], f: OrderFilter) {
  const q = f.q.trim().toLowerCase();
  // A phone number matches however it was typed: with spaces, dots or neither.
  const digits = /^[0-9+() .-]+$/.test(q) ? q.replace(/\D/g, "") : "";
  return orders.filter((o) =>
    (f.status === "all" || (f.status === "new" ? o.status === "pending" : f.status === "suspicious" ? needsCheck(o) : o.status === f.status))
    && (!f.storeId || o.storeId === f.storeId)
    && (!f.from || o.orderedOn >= f.from) && (!f.to || o.orderedOn <= f.to)
    && (!q || `${o.reference} ${o.customerName} ${o.customerContact} ${o.city} ${o.productName ?? ""}`.toLowerCase().includes(q)
      || (digits.length >= 4 && o.customerContact.replace(/\D/g, "").includes(digits))));
}

export function summarizeOrders(orders: Order[]) {
  const revenue = new Map<string, { currency: string; total: number; paidOrders: number }>();
  for (const o of orders) {
    if (o.payment !== "paid") continue;
    const entry = revenue.get(o.currency) ?? { currency: o.currency, total: 0, paidOrders: 0 };
    entry.total += o.total;
    entry.paidOrders += 1;
    revenue.set(o.currency, entry);
  }
  return {
    count: orders.length,
    toFulfil: orders.filter((o) => o.status === "pending" || o.status === "confirmed" || o.status === "processing").length,
    revenue: [...revenue.values()],
  };
}

/** A leading = + - @ makes a spreadsheet run the cell as a formula. */
function cell(value: string | number) {
  let text = String(value);
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function ordersCsv(orders: Order[], stores: Store[]) {
  const header = ["Reference", "Date", "Customer", "Contact", "City", "Address", "Product", "Store", "Items", "Total", "Currency", "Payment", "Status"];
  const rows = orders.map((o) => [
    o.reference, o.orderedOn, o.customerName, o.customerContact, o.city, o.address, o.productName ?? "", stores.find((s) => s.id === o.storeId)?.name ?? "",
    o.items, o.total, o.currency, o.payment, o.status,
  ]);
  return [header, ...rows].map((r) => r.map(cell).join(",")).join("\r\n");
}
