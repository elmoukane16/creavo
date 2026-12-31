/** What the merchant is preparing, and which parts are still unconfirmed AI suggestions. */
import type { AssetInput } from "../assets/types";
import { MAX_IMAGES } from "../products/limits.ts";
import type { ProductInput } from "../products/types";
import { emptyDraft, toPrice, validateStep, type FieldErrors, type ProductDraft } from "../products/validation.ts";
import type { Faq, ProductProfile } from "./profile.ts";

export interface LaunchDraft extends ProductDraft {
  headline: string;
  problems: string[];
  angles: string[];
  sellingPoints: string[];
  faq: Faq[];
  questions: string[];
  productLink: string;
  videoLink: string;
}

export const REVIEW_FIELDS = ["name", "description", "category", "features", "benefits", "targetAudience", "headline", "problems", "angles", "sellingPoints", "faq"] as const;
export type ReviewField = (typeof REVIEW_FIELDS)[number];

export const emptyLaunch: LaunchDraft = {
  ...emptyDraft, headline: "", problems: [], angles: [], sellingPoints: [], faq: [], questions: [], productLink: "", videoLink: "",
};

const isEmpty = (v: unknown) => (Array.isArray(v) ? v.length === 0 : typeof v === "string" && v.trim() === "");

/** Fills only what is empty or still an unconfirmed suggestion, so the merchant's own words are never replaced. */
export function applyProfile(draft: LaunchDraft, unconfirmed: ReadonlySet<ReviewField>, profile: ProductProfile) {
  const suggested: Pick<LaunchDraft, ReviewField> = { ...profile, targetAudience: profile.audience };
  const next: LaunchDraft = { ...draft, questions: profile.questions };
  const pending = new Set<ReviewField>();
  for (const field of REVIEW_FIELDS) {
    if (!isEmpty(draft[field]) && !unconfirmed.has(field)) continue;
    Object.assign(next, { [field]: suggested[field] });
    if (!isEmpty(suggested[field])) pending.add(field);
  }
  return { draft: next, pending };
}

export type LaunchErrors = FieldErrors & Partial<Record<"productLink" | "videoLink", string>>;

export function isWebLink(value: string) {
  try {
    return ["http:", "https:"].includes(new URL(value).protocol);
  } catch {
    return false;
  }
}

const found = (errors: LaunchErrors): LaunchErrors => Object.fromEntries(Object.entries(errors).filter(([, v]) => v));

export function validateStart(d: LaunchDraft): LaunchErrors {
  const { price, targetCountry, currency } = validateStep(1, d);
  const { targetLanguage } = validateStep(2, d);
  const errors: LaunchErrors = { ...validateStep(0, d), price, targetCountry, currency, targetLanguage };
  if (d.images.length > MAX_IMAGES) errors.images = `Use up to ${MAX_IMAGES} photos.`;
  for (const key of ["productLink", "videoLink"] as const) {
    if (d[key].trim() && !isWebLink(d[key].trim())) errors[key] = "Enter a full link that starts with https://";
  }
  return found(errors);
}

export const validateReview = (d: LaunchDraft): LaunchErrors => found({ ...validateStep(1, d), ...validateStep(2, d) });

const clean = (list: string[]) => list.map((s) => s.trim()).filter(Boolean);
export const cleanFaq = (faq: Faq[]) => faq.map(({ q, a }) => ({ q: q.trim(), a: a.trim() })).filter((f) => f.q && f.a);

export const toProductInput = (d: LaunchDraft): ProductInput => ({
  images: d.images, name: d.name.trim(), description: d.description.trim(), category: d.category, sku: d.sku.trim(),
  price: toPrice(d.price), compareAtPrice: null, currency: d.currency,
  features: clean(d.features), benefits: clean(d.benefits), targetCountry: d.targetCountry, targetLanguage: d.targetLanguage,
  targetAudience: d.targetAudience.trim(), marketingTone: d.marketingTone, status: "active",
});

/** Copy for the product's history. The source says whether AI suggested it or the merchant wrote it. */
export function toAssets(d: LaunchDraft, fromAi: ReadonlySet<ReviewField>): Omit<AssetInput, "productId">[] {
  const copy = (field: ReviewField, title: string, lines: string[], separator = "\n") => {
    const text = clean(lines).join(separator);
    return text ? [{ kind: "copy", source: fromAi.has(field) ? "ai-suggestion-approved-by-you" : "written-by-you", title, status: "completed", text, language: d.targetLanguage } as const] : [];
  };
  const link = (title: string, url: string) => (url.trim() ? [{ kind: "copy", source: "reference-link", title, status: "completed", url: url.trim() } as const] : []);
  const questions = clean(d.questions);
  return [
    ...copy("angles", "Marketing angles", d.angles),
    ...copy("sellingPoints", "Selling points", d.sellingPoints),
    ...copy("problems", "Problems it solves", d.problems),
    ...copy("headline", "Landing page headline", [d.headline]),
    ...copy("faq", "Questions and answers", cleanFaq(d.faq).map((f) => `${f.q}\n${f.a}`), "\n\n"),
    ...(questions.length ? [{ kind: "copy", source: "to-check", title: "Facts to check before publishing", status: "completed", text: questions.join("\n") } as const] : []),
    ...link("Product link", d.productLink),
    ...link("Video link", d.videoLink),
  ];
}
