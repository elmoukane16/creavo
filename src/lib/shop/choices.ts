/** Which variant the buyer has in hand, one per piece. Pure rules, used by the product page and the landing page. */
import type { ShopProduct, ShopVariant } from "./types";

export type Axis = "color" | "size" | "model";
export type Choice = Record<Axis, string>;
const AXES: Axis[] = ["color", "size", "model"];

export const choiceOf = (v: ShopVariant): Choice => ({ color: v.color, size: v.size, model: v.model });
export const variantOf = (variants: ShopVariant[], c: Choice) => variants.find((v) => AXES.every((a) => v[a] === c[a]));
export const firstChoice = (variants: ShopVariant[]) => { const v = variants.find((x) => !x.soldOut) ?? variants[0]; return v ? choiceOf(v) : { color: "", size: "", model: "" }; };

export interface OptionValue { value: string; state: "ok" | "soldOut" | "notMade"; /** Only when this option alone decides the price. */ price: number | null; photo: number | null }
/** The options of a product in the order they were typed, each value with the reason it cannot be chosen. */
export function optionsOf(variants: ShopVariant[], current: Choice): { axis: Axis; values: OptionValue[] }[] {
  const prices = new Set(variants.map((v) => v.price));
  const axes = AXES.filter((a) => variants.some((v) => v[a]));
  const decides = axes.find((a) => prices.size > 1 && [...new Set(variants.map((v) => v[a]))].every((x) => new Set(variants.filter((v) => v[a] === x).map((v) => v.price)).size === 1));
  return axes.map((axis) => ({
    axis,
    values: [...new Set(variants.map((v) => v[axis]).filter(Boolean))].map((value) => {
      const own = variants.filter((v) => v[axis] === value);
      const withRest = variantOf(variants, { ...current, [axis]: value });
      // Open when it can be bought with what is chosen, or with another choice of the first option moved along with it.
      const open = withRest ? !withRest.soldOut : own.some((v) => !v.soldOut);
      return { value, state: open || (axis === axes[0] && own.some((v) => !v.soldOut)) ? "ok" as const : withRest || own.every((v) => v.soldOut) ? "soldOut" as const : "notMade" as const,
        price: decides === axis ? own[0].price : null, photo: own.every((v) => v.photo === own[0].photo) ? own[0].photo ?? null : null };
    }),
  }));
}
/** Changes one option. When that combination cannot be bought, the other options move to one that can. */
export function choose(variants: ShopVariant[], current: Choice, axis: Axis, value: string): Choice {
  const next = { ...current, [axis]: value };
  const exact = variantOf(variants, next);
  if (exact && !exact.soldOut) return next;
  const close = variants.filter((v) => v[axis] === value && !v.soldOut).sort((a, b) => AXES.filter((x) => b[x] === current[x]).length - AXES.filter((x) => a[x] === current[x]).length)[0];
  return close ? choiceOf(close) : current;
}

export interface Line { id: string; quantity: number; offer?: "also" | "addon"; host?: string }
/** One line per variant, however the pieces were chosen. */
export function linesOf(product: Pick<ShopProduct, "id" | "variants">, pieces: Choice[]): Line[] {
  if (!product.variants?.length) return [{ id: product.id, quantity: pieces.length }];
  const count = new Map<string, number>();
  for (const c of pieces) { const v = variantOf(product.variants, c); if (v) count.set(v.id, (count.get(v.id) ?? 0) + 1); }
  return [...count].map(([id, quantity]) => ({ id, quantity }));
}

/** Names of common colours in French and English, for a dot beside the word. Unknown names simply have no dot. */
const DOTS: Record<string, string> = { noir: "#1c1c1e", black: "#1c1c1e", blanc: "#ffffff", white: "#ffffff", rouge: "#b3123b", red: "#b3123b", rose: "#d6587f", pink: "#d6587f", bleu: "#1f4fa3", blue: "#1f4fa3", "bleu nuit": "#16325c", navy: "#16325c", vert: "#2e7d32", green: "#2e7d32", jaune: "#f2b632", yellow: "#f2b632", orange: "#ee7b30", violet: "#7a4fb5", purple: "#7a4fb5", gris: "#8a8d93", grey: "#8a8d93", gray: "#8a8d93", marron: "#6b4226", brown: "#6b4226", beige: "#e3d2b3", "doré": "#c89f5b", or: "#c89f5b", gold: "#c89f5b", argent: "#c3c7cc", silver: "#c3c7cc", terre: "#8f3a24", corail: "#f0705c", coral: "#f0705c" };
export const dotOf = (name: string) => DOTS[name.trim().toLowerCase()];
