import type { Order } from "@/lib/commerce/types";
import { browserClient } from "@/lib/supabase/client";
import { supabaseEnabled } from "@/lib/supabase/env";
import { fromRow } from "@/lib/supabase/rows";
import type { CrmCustomer, CustomerNote, NewCustomer, NoteKind } from "./types";

/** The merchant's own customers. Row Level Security limits every query to the signed-in user. */
function db() {
  if (!supabaseEnabled) throw new Error("Accounts are not set up, so nothing can be saved.");
  return browserClient();
}

const OLD_COLUMNS = "id,name,phone,city,address,created_at";
const CUSTOMER_COLUMNS = `${OLD_COLUMNS},email,tags,follow_up_on,follow_up_note`;

type Read = PromiseLike<{ data: object[] | null; error: { code?: string } | null }>;
/** The CRM columns arrive with migration 0013. Until it is applied, customers must still load, without them. */
async function readCustomers(query: (columns: string) => Read) {
  const first = await query(CUSTOMER_COLUMNS);
  if (first.error?.code !== "42703") return first;
  const { data, error } = await query(OLD_COLUMNS);
  return { data: data?.map((row) => ({ email: "", tags: [], follow_up_on: null, follow_up_note: "", ...row })) ?? null, error };
}
const PAGE = 1000; // the most one request returns

async function all<T>(read: (from: number, to: number) => PromiseLike<{ data: object[] | null; error: unknown }>, message: string) {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await read(from, from + PAGE - 1);
    if (error || !data) throw new Error(message);
    rows.push(...data.map((row) => fromRow<T>(row)));
    if (data.length < PAGE) return rows;
  }
}

export async function listCrmCustomers(): Promise<CrmCustomer[]> {
  if (!supabaseEnabled) return [];
  return all<CrmCustomer>((from, to) => readCustomers((columns) => db().from("customers").select(columns).order("created_at", { ascending: false }).order("id").range(from, to).returns<object[]>()), "Could not load your customers.");
}

/** Every order, so that totals stay right past the first thousand. */
export async function listCrmOrders(): Promise<Order[]> {
  if (!supabaseEnabled) return [];
  const columns = "id,store_id,reference,customer_name,customer_contact,items,total,currency,status,payment,ordered_on,product_name,source";
  const page = (select: string) => (from: number, to: number) => db().from("orders").select(select)
    .order("ordered_on", { ascending: false }).order("id").range(from, to).returns<object[]>();
  // "channel" arrives with migration 0012.
  const orders = await all<Order>(async (from, to) => {
    const first = await page(`${columns},channel`)(from, to);
    return first.error?.code === "42703" ? page(columns)(from, to) : first;
  }, "Could not load your orders.");
  return orders.map((o) => ({ ...o, total: Number(o.total) }));
}

export async function getCrmCustomer(id: string): Promise<CrmCustomer | null> {
  const { data, error } = await readCustomers((columns) => db().from("customers").select(columns).eq("id", id).limit(1).returns<object[]>());
  if (error) throw new Error("Could not load this customer.");
  return data?.length ? fromRow<CrmCustomer>(data[0]) : null;
}

const CHECK = "Check the name, phone number and text lengths, then save again.";

export async function addCustomer(c: NewCustomer) {
  const { error } = await db().from("customers").insert(c);
  if (!error) return;
  if (error.code === "23505") throw new Error("A customer with this phone number is already in your list.");
  throw new Error(error.code === "23514" ? CHECK : "Could not add the customer.");
}

/** Adds only new phone numbers; customers already on file are never overwritten. Returns how many were added. */
export async function importCustomers(list: NewCustomer[]) {
  const { data, error } = await db().from("customers").upsert(list, { onConflict: "owner_id,phone_key", ignoreDuplicates: true }).select("id");
  if (error) throw new Error("Could not import the file. Nothing was added.");
  return data.length;
}

/** The phone number is how orders find their customer, so it is not edited here. */
export async function updateCustomer(c: CrmCustomer) {
  const { error } = await db().from("customers").update({
    name: c.name, email: c.email, city: c.city, address: c.address, tags: c.tags,
    follow_up_on: c.followUpOn, follow_up_note: c.followUpNote,
  }).eq("id", c.id);
  if (error) throw new Error(error.code === "23514" ? CHECK : "Could not save the customer.");
}

export async function listNotes(customerId: string): Promise<CustomerNote[]> {
  const { data, error } = await db().from("customer_notes").select("id,customer_id,kind,body,created_at").eq("customer_id", customerId).order("created_at", { ascending: false }).limit(200);
  if (error) throw new Error("Could not load the history.");
  return data.map((row) => fromRow<CustomerNote>(row));
}

export async function addNote(customerId: string, kind: NoteKind, body: string) {
  const { error } = await db().from("customer_notes").insert({ customer_id: customerId, kind, body: body.trim() });
  if (error) throw new Error("Could not save the note.");
}

export async function deleteNote(id: string) {
  const { error } = await db().from("customer_notes").delete().eq("id", id);
  if (error) throw new Error("Could not delete the note.");
}
