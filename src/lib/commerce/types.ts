export const ORDER_STATUSES = ["pending", "confirmed", "processing", "shipped", "delivered", "returned", "cancelled", "refunded"] as const;
export const PAYMENT_STATUSES = ["unpaid", "paid", "refunded"] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];
export type StoreStatus = "active" | "inactive";

export interface Store {
  id: string;
  name: string;
  domain: string;
  platform: string;
  currency: string;
  /** Where it sells: sets the phone code and the language offered. Missing until migration 0018. */
  country?: string;
  status: StoreStatus;
}

export interface Order {
  id: string;
  storeId: string | null;
  /** The seller's own order number, if any. */
  reference: string;
  customerName: string;
  customerContact: string;
  items: number;
  total: number;
  currency: string;
  status: OrderStatus;
  payment: PaymentStatus;
  orderedOn: string; // yyyy-mm-dd
  city: string;
  address: string;
  note: string;
  /** Filled by the public checkout; never edited by hand. */
  productName?: string;
  pageId?: string | null;
  source?: "manual" | "checkout";
  /** "store" for an order from an online shop, whose products are listed in order_items. */
  channel?: "" | "store";
  /** Part of the total, for an order from a shop that charges delivery. */
  deliveryFee?: number;
  /** Reasons to check an order by phone before shipping. */
  flags?: string[];
  /** When the merchant first opened a checkout order; null while it is unread. */
  seenAt?: string | null;
}

/** One product of an online shop order, with the name and price it had when it was ordered. */
export interface OrderItem { id: string; productId: string | null; name: string; unitPrice: number; quantity: number; /** What the line cost, offers included. Empty on orders from before offers. */ lineTotal?: number | null }

/** One line of an order's history: written by the database, or a note or call added by the merchant. */
export interface OrderEvent {
  id: string;
  kind: "created" | "status" | "note" | "call";
  detail: string;
  createdAt: string;
}

export const ORDER_FLAGS: Record<string, string> = {
  repeat_phone: "same phone ordered in the last 24 h",
  link_in_text: "contains a link",
  very_fast: "form filled very fast",
  same_network: "several orders from one network",
  odd_phone: "phone number looks made up",
};

/** A checkout order the merchant has not opened yet. */
export interface NewOrder {
  id: string;
  reference: string;
  customerName: string;
  productName: string;
  total: number;
  currency: string;
}
