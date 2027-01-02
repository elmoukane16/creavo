import { browserClient } from "@/lib/supabase/client";
import type { Guarantee } from "./words";

/** The merchant's side of reviews and page statistics. Row Level Security limits every query to the signed-in user. */
export interface OwnReview { id: string; productId: string; rating: number; body: string; firstName: string; city: string; source: "link" | "hand"; hidden: boolean }

export async function listReviews(productId: string): Promise<OwnReview[]> {
  const { data, error } = await browserClient().from("reviews").select("id,product_id,rating,body,first_name,city,source,hidden").eq("product_id", productId).order("created_at", { ascending: false });
  if (error) throw new Error("Could not load the reviews.");
  return data.map((r) => ({ id: r.id, productId: r.product_id, rating: r.rating, body: r.body, firstName: r.first_name, city: r.city, source: r.source, hidden: r.hidden }));
}
/** A review received another way, with the buyer's consent. It never says "delivered order". */
export async function addReview(r: { productId: string; rating: number; body: string; firstName: string; city: string }) {
  const { error } = await browserClient().from("reviews").insert({ product_id: r.productId, rating: r.rating, body: r.body.trim(), first_name: r.firstName.trim(), city: r.city.trim(), consent: true });
  if (error) throw new Error("Check the review: a first name without a phone number, and 2 to 600 characters.");
}
export async function hideReview(id: string, hidden: boolean) {
  const { error } = await browserClient().from("reviews").update({ hidden }).eq("id", id);
  if (error) throw new Error("Could not save. Try again.");
}
/** The one review link of a delivered order. */
export async function reviewLink(orderId: string): Promise<string> {
  const { data, error } = await browserClient().rpc("review_link", { p_order: orderId });
  if (error || !data) throw new Error("The review link works once the order is delivered.");
  return `${window.location.origin}/r/${data}`;
}
export async function saveGuarantee(storeId: string, guarantee: Guarantee) {
  const { error } = await browserClient().from("storefronts").update({ guarantee }).eq("store_id", storeId);
  if (error) throw new Error("Could not save. Try again.");
}
export interface PageEvent { kind: "left" | "opened"; key: string; n: number }
export async function pageEvents(pageId: string): Promise<PageEvent[]> {
  const { data, error } = await browserClient().from("page_events").select("kind,key,n").eq("page_id", pageId);
  return error ? [] : data as PageEvent[];
}
