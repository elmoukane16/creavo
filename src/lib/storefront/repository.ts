import { browserClient } from "@/lib/supabase/client";
import { supabaseEnabled } from "@/lib/supabase/env";
import { fromRow, toRow } from "@/lib/supabase/rows";
import type { Customer, LandingPage } from "./types";

/** The merchant's own pages and customers. Row Level Security limits every query to the signed-in user. */
function db() {
  if (!supabaseEnabled) throw new Error("Accounts are not set up, so nothing can be saved.");
  return browserClient();
}

const PAGE_COLUMNS = "id,product_id,store_id,slug,title,headline,description,price,compare_at_price,currency,benefits,faq,guarantee,delivery_note,sections,language,status,published_at";

const toPage = (row: object): LandingPage => {
  const page = fromRow<LandingPage>(row);
  return { ...page, price: Number(page.price), compareAtPrice: page.compareAtPrice === null ? null : Number(page.compareAtPrice) };
};

export async function listPages(): Promise<LandingPage[]> {
  if (!supabaseEnabled) return [];
  const { data, error } = await db().from("landing_pages").select(PAGE_COLUMNS).order("updated_at", { ascending: false });
  if (error) throw new Error("Could not load your pages.");
  return data.map(toPage);
}

export async function getPage(id: string): Promise<LandingPage | null> {
  const { data, error } = await db().from("landing_pages").select(PAGE_COLUMNS).eq("id", id).maybeSingle();
  if (error) throw new Error("Could not load this page.");
  return data ? toPage(data) : null;
}

export async function savePage(page: LandingPage) {
  const { error } = await db().from("landing_pages").upsert(toRow(page));
  if (!error) return;
  if (error.code === "23505") throw new Error("That page address is already taken. Choose another.");
  if (error.code === "23514") throw new Error("Check the address, prices and text lengths, then save again.");
  throw new Error("Could not save the page.");
}

export async function deletePage(id: string) {
  const { error } = await db().from("landing_pages").delete().eq("id", id);
  if (error) throw new Error("Could not delete the page.");
}

/** Their orders are kept, without a customer record. */
export async function deleteCustomer(id: string) {
  const { error } = await db().from("customers").delete().eq("id", id);
  if (error) throw new Error("Could not delete the customer.");
}

export async function listCustomers(): Promise<Customer[]> {
  if (!supabaseEnabled) return [];
  const { data, error } = await db().from("customers").select("id,name,phone,city,address,created_at").order("created_at", { ascending: false });
  if (error) throw new Error("Could not load your customers.");
  return data.map((row) => fromRow<Customer>(row));
}
