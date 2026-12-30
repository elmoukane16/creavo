export interface ProductDraft {
  images: import("./types").ProductImage[];
  name: string;
  description: string;
  category: string;
  sku: string;
  price: string;
  compareAtPrice: string;
  currency: string;
  features: string[];
  benefits: string[];
  targetCountry: string;
  targetLanguage: string;
  targetAudience: string;
  marketingTone: string;
  status: "active" | "draft" | "archived";
}

export type FieldErrors = Partial<Record<keyof ProductDraft, string>>;

export const emptyDraft: ProductDraft = {
  images: [], name: "", description: "", category: "", sku: "", price: "", compareAtPrice: "", currency: "USD",
  features: [], benefits: [], targetCountry: "", targetLanguage: "", targetAudience: "", marketingTone: "Friendly",
  status: "active",
};

export const STEPS = ["Images", "Information", "Target market", "Review"] as const;

function parsePrice(v: string) {
  const n = Number(v.replace(",", "."));
  return v.trim() !== "" && Number.isFinite(n) ? n : NaN;
}

export function validateStep(step: number, d: ProductDraft): FieldErrors {
  const e: FieldErrors = {};
  if (step === 0) {
    if (d.images.length === 0) e.images = "Add at least one product image.";
  }
  if (step === 1) {
    if (d.name.trim().length < 2) e.name = "Enter a product name (at least 2 characters).";
    else if (d.name.length > 120) e.name = "Product name must be 120 characters or fewer.";
    if (d.description.length > 2000) e.description = "Description must be 2,000 characters or fewer.";
    if (!d.category) e.category = "Choose a category.";
    const price = parsePrice(d.price);
    if (d.price.trim() === "") e.price = "Enter a selling price.";
    else if (Number.isNaN(price) || price <= 0) e.price = "Enter a valid price greater than 0.";
    if (d.compareAtPrice.trim() !== "") {
      const c = parsePrice(d.compareAtPrice);
      if (Number.isNaN(c) || c <= 0) e.compareAtPrice = "Enter a valid compare-at price.";
      else if (!Number.isNaN(price) && c <= price) e.compareAtPrice = "Compare-at price must be higher than the selling price.";
    }
    if (!d.currency) e.currency = "Choose a currency.";
  }
  if (step === 2) {
    if (!d.targetCountry) e.targetCountry = "Choose a target country.";
    if (!d.targetLanguage) e.targetLanguage = "Choose the content language.";
    if (d.targetAudience.trim().length < 3) e.targetAudience = "Describe who this product is for.";
    if (!d.marketingTone) e.marketingTone = "Choose a marketing tone.";
  }
  return e;
}

/** Which wizard step a field belongs to, used to jump back from the review step. */
export function stepOfField(field: keyof ProductDraft): number {
  if (field === "images") return 0;
  if (["targetCountry", "targetLanguage", "targetAudience", "marketingTone"].includes(field)) return 2;
  return 1;
}

export function toPrice(v: string) {
  return parsePrice(v);
}