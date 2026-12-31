/** Finds products already in the library that look like the one being launched. */
import { slugify } from "../products/slug.ts";
import type { Product } from "../products/types";

export interface Duplicate { product: Product; reason: string }

const SMALL_WORDS = new Set(["a", "an", "the", "for", "and", "of", "with", "de", "du", "des", "la", "le", "les", "et", "pour", "avec", "un", "une", "en"]);
// slugify() turns a name with no Latin letters into "product", which must not match another such name.
const tokens = (name: string) => (/[a-z0-9]/i.test(name.normalize("NFD")) ? slugify(name).split("-").filter((w) => !SMALL_WORDS.has(w)) : []);
const plain = (name: string) => name.normalize("NFC").toLowerCase().replace(/\s+/g, " ").trim();

function similarNames(a: string, b: string) {
  if (plain(a) === plain(b)) return true;
  const x = new Set(tokens(a));
  const y = new Set(tokens(b));
  const shared = [...x].filter((w) => y.has(w)).length;
  if (shared < 2) return false;
  return shared / new Set([...x, ...y]).size >= 0.6 || shared === Math.min(x.size, y.size);
}

export function findDuplicates(draft: Pick<Product, "name" | "images"> & { sku?: string }, products: Product[]): Duplicate[] {
  const sku = draft.sku?.trim().toLowerCase();
  return products.flatMap((product) => {
    const reason = sku && product.sku?.trim().toLowerCase() === sku ? "Same SKU"
      // Photos are re-encoded the same way each time, so an identical file keeps its name and size.
      : product.images.some((i) => draft.images.some((d) => d.name === i.name && d.size === i.size)) ? "Same photo"
      : similarNames(draft.name, product.name) ? "Similar name" : "";
    return reason ? [{ product, reason }] : [];
  }).slice(0, 5);
}
