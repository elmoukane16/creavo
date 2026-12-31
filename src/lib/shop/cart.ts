/** Cart rules. Only product ids and quantities are kept in the buyer's browser, never prices. */
export interface CartLine { id: string; quantity: number }

export const MAX_LINES = 20;
export const MAX_QUANTITY = 10;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

export const cartKey = (slug: string) => `storavid-cart:${slug}`;

/** Reads a stored cart. Anything damaged or out of range is dropped, never thrown. */
export function parseCart(raw: string | null): CartLine[] {
  let value: unknown;
  try { value = JSON.parse(raw ?? "[]"); } catch { return []; }
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  return value.flatMap((line: Partial<CartLine> | null) => {
    const { id, quantity } = line ?? {};
    if (typeof id !== "string" || !UUID.test(id) || seen.has(id) || !Number.isInteger(quantity) || quantity! < 1) return [];
    seen.add(id);
    return [{ id, quantity: Math.min(quantity!, MAX_QUANTITY) }];
  }).slice(0, MAX_LINES);
}

/** Adds to the cart. `full` means a new product did not fit. */
export function addToCart(lines: CartLine[], id: string, quantity: number): { lines: CartLine[]; full: boolean } {
  const existing = lines.find((l) => l.id === id);
  if (existing) return { lines: lines.map((l) => (l === existing ? { id, quantity: Math.min(MAX_QUANTITY, l.quantity + quantity) } : l)), full: false };
  if (lines.length >= MAX_LINES) return { lines, full: true };
  return { lines: [...lines, { id, quantity: Math.min(MAX_QUANTITY, quantity) }], full: false };
}

export const setQuantity = (lines: CartLine[], id: string, quantity: number): CartLine[] =>
  quantity < 1 ? lines.filter((l) => l.id !== id) : lines.map((l) => (l.id === id ? { id, quantity: Math.min(MAX_QUANTITY, quantity) } : l));

export const cartCount = (lines: CartLine[]) => lines.reduce((n, l) => n + l.quantity, 0);

/** Joins the cart with current products. Lines that can no longer be bought are listed apart. */
export function priceCart<T extends { id: string; price: number; soldOut: boolean }>(lines: CartLine[], products: T[]) {
  const byId = new Map(products.map((p) => [p.id, p]));
  const items: { product: T; quantity: number }[] = [];
  const gone: { id: string; product: T | null }[] = [];
  for (const { id, quantity } of lines) {
    const product = byId.get(id);
    if (product && !product.soldOut) items.push({ product, quantity });
    else gone.push({ id, product: product ?? null });
  }
  // Whole cents, so 3 × 0.1 matches the database's exact arithmetic.
  const total = items.reduce((sum, i) => sum + Math.round(i.product.price * 100) * i.quantity, 0) / 100;
  return { items, gone, total };
}
