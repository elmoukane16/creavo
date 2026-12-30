import { browserClient } from "@/lib/supabase/client";
import { supabaseEnabled } from "@/lib/supabase/env";
import { fromRow, toRow } from "@/lib/supabase/rows";
import type { Order, OrderStatus, Store } from "./types";

/**
 * Stores and orders live only in the database: there is no browser fallback to fill with stand-ins.
 * Row Level Security limits every query to the signed-in user.
 */
function db() {
  if (!supabaseEnabled) throw new Error("Accounts are not set up, so nothing can be saved.");
  return browserClient();
}

const toOrder = (row: object) => {
  const order = fromRow<Order>(row);
  return { ...order, total: Number(order.total) };
};

export async function listStores(): Promise<Store[]> {
  if (!supabaseEnabled) return [];
  const { data, error } = await db().from("stores").select("id,name,domain,platform,currency,status").order("created_at", { ascending: false });
  if (error) throw new Error("Could not load your stores.");
  return data.map((row) => fromRow<Store>(row));
}

/** Inserts, or updates when the id already exists. The database sets the owner. */
export async function saveStore(store: Store) {
  const { error } = await db().from("stores").upsert(toRow(store));
  if (error) throw new Error("Could not save the store.");
}

/** Its orders are kept, without a store. */
export async function deleteStore(id: string) {
  const { error } = await db().from("stores").delete().eq("id", id);
  if (error) throw new Error("Could not delete the store.");
}

export async function listOrders(): Promise<Order[]> {
  if (!supabaseEnabled) return [];
  const { data, error } = await db()
    .from("orders")
    .select("id,store_id,reference,customer_name,customer_contact,items,total,currency,status,payment,ordered_on,city,address,note,product_name,page_id,source")
    .order("ordered_on", { ascending: false })
    .order("created_at", { ascending: false });
  if (error) throw new Error("Could not load your orders.");
  return data.map(toOrder);
}

export async function saveOrder(order: Order) {
  const { error } = await db().from("orders").upsert(toRow(order));
  if (error) throw new Error("Could not save the order.");
}

/** Cash on delivery: a delivered parcel is a paid one, and a refund returns it. */
export async function setOrderStatus(id: string, status: OrderStatus) {
  const patch = { status, ...(status === "delivered" ? { payment: "paid" } : status === "refunded" ? { payment: "refunded" } : {}) };
  const { error } = await db().from("orders").update(patch).eq("id", id);
  if (error) throw new Error("Could not update the order.");
}

export async function deleteOrder(id: string) {
  const { error } = await db().from("orders").delete().eq("id", id);
  if (error) throw new Error("Could not delete the order.");
}
