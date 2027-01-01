import { productRepository } from "@/lib/products";
import { browserClient } from "@/lib/supabase/client";
import { supabaseEnabled } from "@/lib/supabase/env";
import { fromRow, toRow } from "@/lib/supabase/rows";
import { toProduct } from "./draft";
import type { Research, ResearchInput, Source, SourceInput } from "./types";

/** The merchant's own research. Row Level Security limits every query to the signed-in user. */
function db() {
  if (!supabaseEnabled) throw new Error("Accounts are not set up, so nothing can be saved.");
  return browserClient();
}

/** The tables arrive with migration 0014. Until it is applied, the page says so instead of failing without a reason. */
function fail(error: { code?: string }, message: string): never {
  if (error.code === "42P01" || error.code === "PGRST205") throw new Error("Product Research needs a database update before it can be used.");
  throw new Error(error.code === "23514" ? "Check the numbers and text lengths, then save again." : message);
}

const NUMBERS = ["price", "unitCost", "deliveryCost", "failedCost", "adCost", "deliveryRate"] as const;
function toResearch(row: object) {
  const r = fromRow<Research>(row);
  for (const key of NUMBERS) r[key] = r[key] === null ? null : Number(r[key]);
  return r;
}

export type ResearchRow = Research & { sources: Pick<Source, "kind">[] };

const PAGE = 1000; // the most one request returns
async function pages(read: (from: number, to: number) => PromiseLike<{ data: object[] | null; error: { code?: string } | null }>) {
  const rows: object[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await read(from, from + PAGE - 1);
    if (error || !data) fail(error ?? {}, "Could not load your research.");
    rows.push(...data);
    if (data.length < PAGE) return rows;
  }
}

export async function listResearch(): Promise<ResearchRow[]> {
  const [research, sources] = await Promise.all([
    pages((from, to) => db().from("product_research").select("*").order("updated_at", { ascending: false }).order("id").range(from, to)),
    pages((from, to) => db().from("research_sources").select("id,research_id,kind").order("id").range(from, to)),
  ]);
  const kinds = Map.groupBy(sources.map((s) => fromRow<Source>(s)), (s) => s.researchId);
  return research.map((row) => { const r = toResearch(row); return { ...r, sources: kinds.get(r.id) ?? [] }; });
}

export async function getResearch(id: string): Promise<{ research: Research; sources: Source[] } | null> {
  const { data, error } = await db().from("product_research").select("*").eq("id", id).limit(1);
  if (error?.code === "22P02") return null; // not an id
  if (error) fail(error, "Could not load this research.");
  if (!data.length) return null;
  const found = await db().from("research_sources").select("*").eq("research_id", id).order("created_at", { ascending: false });
  if (found.error) fail(found.error, "Could not load the sources.");
  return { research: toResearch(data[0]), sources: found.data.map((s) => fromRow<Source>(s)) };
}

export async function addResearch(input: ResearchInput): Promise<Research> {
  const { data, error } = await db().from("product_research").insert(toRow(input)).select("*").single();
  if (error) fail(error, "Could not save the research.");
  return toResearch(data);
}

export async function updateResearch(id: string, input: ResearchInput): Promise<Research> {
  const { data, error } = await db().from("product_research").update({ ...toRow(input), updated_at: new Date().toISOString() }).eq("id", id).select("*").single();
  if (error) fail(error, "Could not save the research.");
  return toResearch(data);
}

export async function deleteResearch(id: string) {
  const { error } = await db().from("product_research").delete().eq("id", id);
  if (error) fail(error, "Could not delete the research.");
}

export async function addSource(researchId: string, s: SourceInput): Promise<Source> {
  const { data, error } = await db().from("research_sources")
    .insert({ research_id: researchId, kind: s.kind, finding: s.finding.trim(), url: new URL(s.url.trim()).href, seen_on: s.seenOn }).select("*").single();
  if (error) fail(error, "Could not save the source.");
  return fromRow<Source>(data);
}

export async function deleteSource(id: string) {
  const { error } = await db().from("research_sources").delete().eq("id", id);
  if (error) fail(error, "Could not delete the source.");
}

/**
 * Saves the research as a draft product. The product takes the research's own id, so a second click or a retry after
 * a lost connection finds the first one instead of making another.
 */
export async function saveToProducts(r: Research): Promise<string> {
  if (r.productId) return r.productId;
  if (!(await productRepository.get(r.id))) await productRepository.create(toProduct(r), "", { id: r.id });
  const { error } = await db().from("product_research").update({ product_id: r.id, stage: "chosen", updated_at: new Date().toISOString() }).eq("id", r.id);
  if (error) fail(error, "The product is saved, but not linked to this research. Press the button again.");
  return r.id;
}
