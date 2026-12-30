import type { Order, OrderStatus } from "./types";

/** The tabs of the order list. Together they cover every status exactly once. */
export const OPEN_TABS = ["pending", "confirmed", "processing", "shipped", "delivered"] as const satisfies readonly OrderStatus[];
export const CLOSED_STATUSES = ["returned", "cancelled", "refunded"] as const satisfies readonly OrderStatus[];

export const isClosed = (status: OrderStatus) => (CLOSED_STATUSES as readonly OrderStatus[]).includes(status);

/**
 * The next buyer to call: the first pending order after the current one in the list, then from the top.
 * Orders already tried in this sitting (no answer) come up again only when nobody else is left.
 */
export function nextToCall(orders: Order[], currentId: string | null = null, tried: ReadonlySet<string> = new Set()): Order | null {
  const at = orders.findIndex((o) => o.id === currentId);
  const queue = [...orders.slice(at + 1), ...orders.slice(0, Math.max(at, 0))].filter((o) => o.status === "pending" && o.id !== currentId);
  return queue.find((o) => !tried.has(o.id)) ?? (currentId === null ? queue[0] ?? null : null);
}

/** The usual next step for an order that has been confirmed. */
export const NEXT_STEP: Partial<Record<OrderStatus, { label: string; status: OrderStatus }>> = {
  confirmed: { label: "Start processing", status: "processing" },
  processing: { label: "Mark as shipped", status: "shipped" },
  shipped: { label: "Mark as delivered", status: "delivered" },
};

/** What saving a status also does to the payment, in words. The rule itself is in setOrderStatus. */
export const paymentEffect = (status: OrderStatus) =>
  status === "delivered" ? "This also marks the order as paid." : status === "refunded" ? "This also marks the payment as refunded." : "";

/** A number the phone app can dial, or "" when the contact is not a phone number. */
export function dialable(contact: string) {
  const phone = contact.includes("@") ? "" : contact.replace(/[^0-9+]/g, "");
  return phone.length >= 6 ? phone : "";
}
