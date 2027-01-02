/** Sizes, colours and models of a product. Rules only; saving is in variants-repository.ts. */
import { parseAmount } from "../research/draft.ts";

export interface Variant {
  id: string;
  color: string;
  size: string;
  model: string;
  sku: string;
  /** Null means the product's own price. */
  price: number | null;
  available: boolean;
  /** Pieces left, or null when they are not counted. */
  stock?: number | null;
  /** Id of one of the product's photos, or "". */
  imageId?: string;
}
export interface VariantDraft extends Omit<Variant, "price" | "stock"> { price: string; stock?: string }
export const MAX_VARIANTS = 50;

export const variantLabel = (v: Pick<Variant, "color" | "size" | "model">) => [v.color, v.size, v.model].map((t) => t.trim()).filter(Boolean).join(" / ");
export const variantKey = (v: Pick<Variant, "color" | "size" | "model">) => [v.size, v.color, v.model].map((t) => t.trim().toLowerCase()).join("\u0000");
export const toVariantDraft = ({ stock, ...v }: Variant): VariantDraft => ({ ...v, price: v.price === null ? "" : String(v.price), ...(stock != null && { stock: String(stock) }) });

/** "Red, Blue" and "S, M" make four variants. Ones that exist already are kept as they are. */
export function combine(existing: VariantDraft[], lists: { color: string; size: string; model: string }, newId: () => string): VariantDraft[] {
  const split = (t: string) => {
    const all = t.split(/[,\n;]/).map((x) => x.trim().slice(0, 40).trim()).filter(Boolean);
    const once = all.filter((x, i) => all.findIndex((y) => y.toLowerCase() === x.toLowerCase()) === i);
    return once.length ? once : [""];
  };
  const have = new Set(existing.map(variantKey));
  const added: VariantDraft[] = [];
  for (const color of split(lists.color)) for (const size of split(lists.size)) for (const model of split(lists.model)) {
    const v = { id: newId(), color, size, model, sku: "", price: "", available: true };
    if (variantLabel(v) && !have.has(variantKey(v))) { have.add(variantKey(v)); added.push(v); }
  }
  return [...existing, ...added];
}

/** Empty means the stock is not counted. Anything that is not a whole number from 0 comes back as NaN. */
export const readStock = (text: string): number | null => (!text.trim() ? null : /^\d{1,6}$/.test(text.trim()) ? Number(text) : NaN);

/** Errors by variant id. */
export function readVariants(drafts: VariantDraft[]): { variants: Variant[]; errors: Record<string, string>; problem: string | null } {
  const errors: Record<string, string> = {};
  const seen = new Set<string>(), skus = new Set<string>();
  const variants = drafts.map((d) => {
    const v = { ...d, color: d.color.trim(), size: d.size.trim(), model: d.model.trim(), sku: d.sku.trim(), price: parseAmount(d.price), ...(d.stock !== undefined && { stock: readStock(d.stock) }) } as Variant;
    const key = variantKey(v), sku = v.sku.toLowerCase();
    if (!variantLabel(v)) errors[d.id] = "Enter a colour, size or model.";
    else if (seen.has(key)) errors[d.id] = "This one is listed twice.";
    else if (v.price !== null && !(v.price > 0)) errors[d.id] = "Enter a price above 0, or leave it empty.";
    else if (v.stock != null && !Number.isInteger(v.stock)) errors[d.id] = "Enter the stock as a whole number, or leave it empty.";
    else if (sku && skus.has(sku)) errors[d.id] = "Another variant has this SKU.";
    seen.add(key);
    if (sku) skus.add(sku);
    return v;
  });
  const problem = drafts.length > MAX_VARIANTS ? `A product can have up to ${MAX_VARIANTS} variants.` : null;
  return { variants, errors, problem };
}
