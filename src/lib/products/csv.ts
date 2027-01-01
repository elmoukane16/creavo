/** Products as a spreadsheet file: one line per variant, or one line for a product without any. */
import { cell, parseCsv } from "../crm/csv.ts";
import { CURRENCIES, countryNames, currencyOf } from "../currency.ts";
import { parseAmount } from "../research/draft.ts";
import { categories, languages } from "./options.ts";
import type { Product, ProductInput } from "./types.ts";
import { MAX_VARIANTS, variantKey, variantLabel, type Variant } from "./variants.ts";

export const MAX_PRODUCTS = 200;
const COLUMNS = ["name", "sku", "description", "category", "price", "compare_at_price", "currency", "country", "language", "audience", "status", "features", "benefits", "color", "size", "model", "variant_sku", "variant_price", "available"] as const;
type Column = (typeof COLUMNS)[number];
const OTHER_NAMES: Partial<Record<Column, string[]>> = {
  name: ["nom", "product", "produit", "title", "titre"], price: ["prix", "selling price"], compare_at_price: ["compare at price", "prix barré", "prix barre"], currency: ["devise"],
  country: ["pays", "target country"], category: ["catégorie", "categorie"], language: ["langue"], audience: ["target audience"], color: ["couleur", "colour"], size: ["taille"], model: ["modèle", "modele"], available: ["disponible", "in stock"],
};
const COUNTRY_NAMES: Record<string, string> = { "sénégal": "Senegal", "ivory coast": "Côte d'Ivoire", "cote d'ivoire": "Côte d'Ivoire", tchad: "Chad", tanzanie: "Tanzania", zambie: "Zambia", rdc: "DR Congo", drc: "DR Congo", "rd congo": "DR Congo", "guinée": "Guinea", cameroun: "Cameroon" };

export function productsCsv(products: Product[], variants: Map<string, Variant[]>) {
  const lines = products.flatMap((p) => {
    const own = [p.name, p.sku ?? "", p.description, p.category, p.price, p.compareAtPrice ?? "", p.currency, p.targetCountry, p.targetLanguage, p.targetAudience, p.status, p.features.join("|"), p.benefits.join("|")];
    const list = variants.get(p.id) ?? [];
    return list.length ? list.map((v) => [...own, v.color, v.size, v.model, v.sku, v.price ?? "", v.available ? "yes" : "no"]) : [[...own, "", "", "", "", "", ""]];
  });
  return `\uFEFF${[[...COLUMNS], ...lines].map((l) => l.map(cell).join(",")).join("\r\n")}\r\n`;
}

export interface ImportedProduct { /** Line in the file. */ line: number; input: ProductInput; variants: Omit<Variant, "id">[] }
export interface ProductImport { ready: ImportedProduct[]; duplicates: { line: number; name: string; reason: string }[]; errors: { line: number; message: string }[]; error: string | null }

const same = (t: string) => t.trim().toLowerCase();

/**
 * Reads the file without changing anything. A product already in the list, by SKU or by name and country, is set aside
 * and never overwritten. One wrong line stops its whole product, so a product never arrives with some variants missing.
 */
export function readProductsCsv(text: string, existing: Pick<Product, "name" | "sku" | "targetCountry">[]): ProductImport {
  const [header = [], ...rows] = parseCsv(text);
  const at = Object.fromEntries(COLUMNS.map((c) => [c, header.findIndex((h) => { const name = same(h); return name === c || name === c.replace(/_/g, " ") || !!OTHER_NAMES[c]?.includes(name); })])) as Record<Column, number>;
  const stop = (error: string): ProductImport => ({ ready: [], duplicates: [], errors: [], error });
  if (at.name < 0 || at.price < 0 || at.country < 0) return stop("The first line needs the columns name, price and country.");
  if (!rows.length) return stop("The file has no products.");
  if (rows.length > MAX_PRODUCTS * MAX_VARIANTS) return stop("The file is too long.");

  const errors: ProductImport["errors"] = [];
  const broken = new Set<string>();
  const found = new Map<string, ImportedProduct>();
  rows.forEach((row, i) => {
    const line = i + 2;
    const read = (c: Column) => (at[c] < 0 ? "" : (row[at[c]] ?? "").trim().replace(/^'(?=[=+\-@])/, ""));
    const country = countryNames.find((c) => same(c) === same(read("country")).replace(/’/g, "'")) ?? COUNTRY_NAMES[same(read("country")).replace(/’/g, "'")] ?? "";
    const name = read("name"), sku = read("sku");
    const key = `${same(name)}\u0000${country}\u0000${same(sku)}`;
    const wrong = (message: string) => { errors.push({ line, message }); broken.add(key); };
    if (name.length < 2 || name.length > 120) return wrong("The name must have 2 to 120 characters.");
    if (!country) return wrong(`Unknown country: “${read("country")}”.`);
    const price = parseAmount(read("price")), compare = parseAmount(read("compare_at_price"));
    if (price === null || !(price > 0)) return wrong("The price must be a number above 0.");
    if (compare !== null && !(compare > price)) return wrong("The compare-at price must be higher than the price.");
    const currency = read("currency").toUpperCase() || currencyOf(country);
    if (!Object.hasOwn(CURRENCIES, currency)) return wrong(currency ? `Unknown currency: “${currency}”.` : "Add a currency for this country.");
    if (read("description").length > 2000) return wrong("The description is longer than 2,000 characters.");

    let product = found.get(key);
    if (product && (product.input.price !== price || product.input.currency !== currency)) return wrong("This product has another price or currency on an earlier line. Use variant_price for a variant.");
    const list = (c: Column) => read(c).split("|").map((x) => x.trim()).filter(Boolean);
    product ??= { line, variants: [], input: {
      name, sku, description: read("description"), images: [], price, compareAtPrice: compare, currency, features: list("features"), benefits: list("benefits"),
      category: categories.find((c) => same(c) === same(read("category"))) ?? "Other", targetCountry: country, targetLanguage: languages.find((l) => same(l) === same(read("language"))) ?? "French",
      targetAudience: read("audience"), marketingTone: "Friendly",
      status: "draft", // no photos come with the file
    } };
    const variant = { color: read("color"), size: read("size"), model: read("model"), sku: read("variant_sku"), price: parseAmount(read("variant_price")), available: !/^(no|non|0|false|faux)$/i.test(read("available")) };
    if (variantLabel(variant)) {
      if ([variant.color, variant.size, variant.model].some((t) => t.length > 40) || variant.sku.length > 60) return wrong("A colour, size, model or SKU is too long.");
      if (variant.price !== null && !(variant.price > 0)) return wrong("The variant price must be a number above 0.");
      if (product.variants.some((v) => variantKey(v) === variantKey(variant))) return wrong(`${variantLabel(variant)} is listed twice.`);
      if (product.variants.length >= MAX_VARIANTS) return wrong(`A product can have up to ${MAX_VARIANTS} variants.`);
      product.variants.push(variant);
    } else if (found.has(key)) return wrong("This product is already on an earlier line.");
    found.set(key, product);
  });

  const skus = new Map(existing.filter((p) => p.sku?.trim()).map((p) => [same(p.sku!), p.name]));
  const names = new Set(existing.map((p) => `${same(p.name)}\u0000${p.targetCountry}`));
  const ready: ImportedProduct[] = [], duplicates: ProductImport["duplicates"] = [];
  for (const [key, p] of found) {
    if (broken.has(key)) continue;
    const sku = same(p.input.sku ?? ""), byName = `${same(p.input.name)}\u0000${p.input.targetCountry}`;
    const reason = sku && skus.has(sku) ? `SKU ${p.input.sku} is used by “${skus.get(sku)}”` : names.has(byName) ? `the same name already exists for ${p.input.targetCountry}` : "";
    if (reason) { duplicates.push({ line: p.line, name: p.input.name, reason }); continue; }
    if (sku) skus.set(sku, p.input.name);
    names.add(byName);
    ready.push(p);
  }
  if (ready.length > MAX_PRODUCTS) return stop(`Import at most ${MAX_PRODUCTS} products at a time.`);
  return { ready, duplicates, errors, error: null };
}
