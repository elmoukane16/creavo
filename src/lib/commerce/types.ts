export const ORDER_STATUSES = ["pending", "processing", "shipped", "delivered", "cancelled", "refunded"] as const;
export const PAYMENT_STATUSES = ["unpaid", "paid", "refunded"] as const;
export const CURRENCIES = ["USD", "EUR", "GBP", "MAD", "XOF", "XAF", "GNF", "TZS"] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];
export type StoreStatus = "active" | "inactive";

export interface Store {
  id: string;
  name: string;
  domain: string;
  platform: string;
  currency: string;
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
}
