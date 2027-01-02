import { browserClient } from "@/lib/supabase/client";
import { supabaseEnabled } from "@/lib/supabase/env";
import { fromRow, toRow } from "@/lib/supabase/rows";
import { mediaPaths, removePublic } from "@/lib/shop/media";
import { getStorefront, listEntries } from "@/lib/shop/repository";
import type { NewOrder, Order, OrderEvent, OrderItem, OrderStatus, Store } from "./types";

/**
 * Stores and orders live only in the database: there is no browser fallback to fill with stand-ins.
 * Row Level Security limits every query to the signed-in user.
 */
function db() {
  if (!supabaseEnabled) throw new Error("Accounts are not set up, so nothing can be saved.");
  return browserClient();
}

const ORDER_COLUMNS = "id,store_id,reference,customer_name,customer_contact,items,total,currency,status,payment,ordered_on,city,address,note,product_name,page_id,source,flags,seen_at";

const toOrder = (row: object) => {
  const order = fromRow<Order>(row);
  return { ...order, total: Number(order.total), ...(order.deliveryFee !== undefined && { deliveryFee: Number(order.deliveryFee) }) };
};

export async function listStores(): Promise<Store[]> {
  if (!supabaseEnabled) return [];
  const read = (columns: string) => db().from("stores").select(columns).order("created_at", { ascending: false }).returns<object[]>();
  let { data, error } = await read("id,name,domain,platform,currency,status,country");
  // "country" arrives with migration 0018.
  if (error?.code === "42703") ({ data, error } = await read("id,name,domain,platform,currency,status"));
  if (error) throw new Error("Could not load your stores.");
  return (data ?? []).map((row) => fromRow<Store>(row));
}

/** Inserts, or updates when the id already exists. The database sets the owner. */
export async function saveStore(store: Store) {
  const { error } = await db().from("stores").upsert(toRow(store));
  if (error) throw new Error("Could not save the store.");
}

/** Its orders are kept, without a store. Its shop closes and the shop's public photos are deleted. */
export async function deleteStore(id: string) {
  const [shop, entries] = await Promise.all([getStorefront(id).catch(() => null), listEntries({ storeId: id }).catch(() => [])]);
  const { error } = await db().from("stores").delete().eq("id", id);
  if (error) throw new Error("Could not delete the store.");
  await removePublic([shop?.logoPath ?? "", shop?.coverPath ?? "", ...(shop?.slides ?? []).flatMap((s) => [s.phone, s.desktop]), ...entries.flatMap((e) => mediaPaths(e.media))]).catch(() => undefined);
}

export async function listOrders(): Promise<Order[]> {
  if (!supabaseEnabled) return [];
  const read = (columns: string) => db().from("orders").select(columns)
    .order("ordered_on", { ascending: false })
    .order("created_at", { ascending: false })
    .returns<object[]>();
  let { data, error } = await read(`${ORDER_COLUMNS},channel,delivery_fee`);
  // "channel" arrives with migration 0012 and "delivery_fee" with 0018. Until they are applied, orders must still load.
  if (error?.code === "42703") ({ data, error } = await read(`${ORDER_COLUMNS},channel`));
  if (error?.code === "42703") ({ data, error } = await read(ORDER_COLUMNS));
  if (error) throw new Error("Could not load your orders.");
  return (data ?? []).map(toOrder);
}

/** The newest unread checkout orders and how many there are, in one indexed query. */
export async function listNewOrders(): Promise<{ orders: NewOrder[]; count: number }> {
  if (!supabaseEnabled) return { orders: [], count: 0 };
  const { data, error, count } = await db()
    .from("orders")
    .select("id,reference,customer_name,product_name,total,currency", { count: "exact" })
    .eq("source", "checkout").is("seen_at", null)
    .order("created_at", { ascending: false })
    .limit(10);
  if (error) throw new Error("Could not check for new orders.");
  return { orders: data.map((row) => fromRow<NewOrder>(row)), count: count ?? data.length };
}

/** Marks one alert, or all of them, as read. */
export async function markOrdersSeen(id?: string) {
  let query = db().from("orders").update({ seen_at: new Date().toISOString() }).eq("source", "checkout").is("seen_at", null);
  if (id) query = query.eq("id", id);
  const { error } = await query;
  if (error) throw new Error("Could not mark it as read.");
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

export async function listOrderItems(orderId: string): Promise<OrderItem[]> {
  const { data, error } = await db().from("order_items").select("id,product_id,name,unit_price,quantity,line_total").eq("order_id", orderId).order("position");
  if (error) throw new Error("Could not load the products of this order.");
  return data.map((row) => { const item = fromRow<OrderItem>(row); return { ...item, unitPrice: Number(item.unitPrice), lineTotal: item.lineTotal == null ? null : Number(item.lineTotal) }; });
}

export async function listOrderEvents(orderId: string): Promise<OrderEvent[]> {
  const { data, error } = await db().from("order_events").select("id,kind,detail,created_at").eq("order_id", orderId).order("created_at", { ascending: false });
  if (error) throw new Error("Could not load the order history.");
  return data.map((row) => fromRow<OrderEvent>(row));
}

/** A private note or the result of a phone call. Only the merchant can ever read it. */
export async function addOrderEvent(orderId: string, kind: "note" | "call", detail: string) {
  const { error } = await db().from("order_events").insert({ order_id: orderId, kind, detail });
  if (error) throw new Error("Could not save that.");
}

export async function deleteOrder(id: string) {
  const { error } = await db().from("orders").delete().eq("id", id);
  if (error) throw new Error("Could not delete the order.");
}
