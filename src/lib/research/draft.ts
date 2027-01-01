import { currencyOf } from "@/lib/currency";
import type { ProductInput } from "@/lib/products/types";
import type { Costs, Research, ResearchInput, SourceInput } from "./types";

export const COST_FIELDS: { id: keyof Costs; label: string; hint: string }[] = [
  { id: "price", label: "Selling price", hint: "What the buyer pays" },
  { id: "unitCost", label: "Cost of one item", hint: "With shipping to the country" },
  { id: "deliveryCost", label: "Delivery", hint: "Per delivered order" },
  { id: "failedCost", label: "Refused delivery", hint: "Lost each time" },
  { id: "adCost", label: "Ads", hint: "Per order placed" },
  { id: "deliveryRate", label: "Delivered orders, %", hint: "Out of 100 placed" },
];

/** What the form holds: numbers as typed, lists one per line. */
export interface ResearchDraft extends Omit<ResearchInput, keyof Costs | "painPoints"> { costs: Record<keyof Costs, string>; painPoints: string }

export function toDraft(r: Research): ResearchDraft {
  const { id: _, productId: _p, createdAt: _c, updatedAt: _u, price, unitCost, deliveryCost, failedCost, adCost, deliveryRate, painPoints, ...rest } = r;
  const text = (n: number | null) => (n === null ? "" : String(n));
  return {
    ...rest, painPoints: painPoints.join("\n"),
    costs: { price: text(price), unitCost: text(unitCost), deliveryCost: text(deliveryCost), failedCost: text(failedCost), adCost: text(adCost), deliveryRate: text(deliveryRate) },
  };
}

/** "20 000", "20,000" and "20000" are the same; "12,5" and "12.5" too. Empty is null and anything unclear is NaN. */
export function parseAmount(text: string): number | null {
  let t = text.replace(/[\s\u00a0\u202f]/g, "");
  if (!t) return null;
  if (/^\d{1,3}([.,]\d{3})+$/.test(t)) t = t.replace(/[.,]/g, "");
  return /^\d+([.,]\d+)?$/.test(t) ? Number(t.replace(",", ".")) : NaN;
}

const readCosts = (d: ResearchDraft) => Object.fromEntries(COST_FIELDS.map(({ id }) => [id, parseAmount(d.costs[id])])) as unknown as Costs;

/** Costs for the live score: a number that is not valid yet counts as missing. */
export function liveCosts(d: ResearchDraft): Costs {
  const c = readCosts(d);
  for (const { id } of COST_FIELDS) if (costError(id, c[id])) c[id] = null;
  return c;
}

function costError(id: keyof Costs, n: number | null) {
  if (n === null) return undefined;
  if (Number.isNaN(n)) return "Enter a number.";
  if (id === "price" && n <= 0) return "Enter a price above 0.";
  if (id === "deliveryRate" && (n <= 0 || n > 100)) return "Enter a number from 1 to 100.";
  return n > 9_999_999_999 ? "This number is too large." : undefined;
}

export function readDraft(d: ResearchDraft): { input: ResearchInput; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  const costs = readCosts(d);
  for (const { id } of COST_FIELDS) { const e = costError(id, costs[id]); if (e) errors[id] = e; }
  const name = d.name.trim();
  if (name.length < 2 || name.length > 120) errors.name = "Enter a name of 2 to 120 characters.";
  const painPoints = [...new Set(d.painPoints.split("\n").map((p) => p.trim()).filter(Boolean))];
  if (painPoints.length > 10 || painPoints.join("").length > 1600) errors.painPoints = "Keep it to 10 short lines.";
  const { costs: _, ...rest } = d;
  return { errors, input: { ...rest, ...costs, name, painPoints, problem: d.problem.trim(), solution: d.solution.trim(), audience: d.audience.trim() } };
}

export function newResearch(name: string, targetCountry: string): ResearchInput {
  return {
    name: name.trim(), targetCountry, currency: currencyOf(targetCountry), category: "", stage: "idea", problem: "", solution: "", audience: "",
    painPoints: [], price: null, unitCost: null, deliveryCost: null, failedCost: null, adCost: null, deliveryRate: null, ratings: {},
  };
}

/**
 * The same product for another country. What the product is carries over. Prices, costs, sources and the demand and
 * competition ratings do not: they were true for the first country only.
 */
export function forCountry(r: Research, targetCountry: string): ResearchInput {
  const { problem, delivery, video } = r.ratings;
  return {
    ...newResearch(r.name, targetCountry), category: r.category, problem: r.problem, solution: r.solution, audience: r.audience, painPoints: r.painPoints,
    ratings: Object.fromEntries(Object.entries({ problem, delivery, video }).filter(([, v]) => v !== undefined)),
  };
}

export function sourceError(s: SourceInput, today: string): string | null {
  if (s.finding.trim().length < 3) return "Write what you saw.";
  let url: URL;
  try { url = new URL(s.url.trim()); } catch { return "Paste the full link, starting with https://"; }
  if (!/^https?:$/.test(url.protocol) || !url.hostname.includes(".")) return "Paste the full link, starting with https://";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s.seenOn) || s.seenOn > today) return "Choose the day you saw it.";
  return null;
}

const ENGLISH = ["Tanzania", "Zambia", "Zimbabwe"];

/** A draft in Products. It has no photo yet, so it stays a draft until the merchant adds one. */
export function toProduct(r: Research): ProductInput {
  if (!r.price) throw new Error("Add a selling price first.");
  return {
    name: r.name, description: r.solution || r.problem, images: [], price: r.price, compareAtPrice: null, currency: r.currency,
    features: [], benefits: [], category: r.category || "Other", sku: "", targetCountry: r.targetCountry,
    targetLanguage: ENGLISH.includes(r.targetCountry) ? "English" : "French", targetAudience: r.audience, marketingTone: "Friendly", status: "draft",
  };
}

export function filterResearch<T extends Research>(list: T[], f: { q: string; country: string; stage: string }) {
  const q = f.q.trim().toLowerCase();
  return list.filter((r) => (!f.country || r.targetCountry === f.country) && (!f.stage || r.stage === f.stage)
    && (!q || [r.name, r.problem, r.solution, r.category, ...r.painPoints].some((t) => t.toLowerCase().includes(q))));
}
