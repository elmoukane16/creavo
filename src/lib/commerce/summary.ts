import type { Order, Store } from "./types";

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
