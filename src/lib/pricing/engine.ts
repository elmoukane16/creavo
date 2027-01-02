/**
 * Percentage or manual prices, for the merchant's screen. Buyers see and pay what the database computes (0018: percent_price,
 * offer_price, variant_price); tests/offers.test.ts holds the two together. Amounts are counted in cents, so nothing drifts.
 */
export type Rule = { mode: "percent"; percent: number } | { mode: "manual"; price: number };
export type Tier = Rule & { quantity: number };
export type ExtraOffer = Rule & { on: boolean; product: string };

/** Everything set for one product in one shop. Saved as store_products.pricing. */
export interface Pricing {
  rounding?: number;
  /** By variant id. Percentages go both ways here: +40 for a larger size. */
  variants?: Record<string, Rule>;
  quantity?: { on: boolean; tiers: Tier[] };
  addon?: ExtraOffer;
  after?: ExtraOffer;
  also?: { on: boolean; products: string[] };
  /** What one piece costs to buy, and what one order costs in delivery and ads. Never shown to buyers. */
  cost?: number;
  other?: number;
}

/** Currencies paid in whole units. The same list is in money_unit(). */
const WHOLE = ["XOF", "XAF", "GNF", "CDF", "TZS"];
const unitCents = (currency: string) => (WHOLE.includes(currency) ? 100 : 1);
const cents = (n: number) => Math.round(n * 100);

/** Dirhams have centimes, and a price typed with some keeps them, but a percentage gives whole dirhams. Same rule as percent_price(). */
const percentUnit = (currency: string) => (currency === "MAD" ? 100 : unitCents(currency));

/** 0 means no rounding. */
export const roundings = (currency: string) => (WHOLE.includes(currency) || currency === "NGN" ? [0, 100, 500, 1000] : [0, 1, 5, 10]);

/** An amount changed by a percentage, then rounded. A rounding never makes something free or dearer. */
export function percentPrice(normal: number, percent: number, rounding: number, currency: string): number {
  if (percent === 0) return normal;
  if (percent === -100) return 0;
  const n = cents(normal), whole = (unit: number) => Math.round((n * (100 + percent)) / (100 * unit)) * unit;
  const exact = whole(percentUnit(currency)) || whole(unitCents(currency));
  const step = cents(rounding);
  const rounded = step ? Math.round((n * (100 + percent)) / (100 * step)) * step : exact;
  return (rounded === 0 ? exact : percent < 0 ? Math.min(rounded, n) : Math.max(rounded, n)) / 100;
}

/** `base` is the amount a manual price was typed for; dearer pieces get the same amount off. */
export function offerPrice(rule: Rule, base: number, normal: number, rounding: number, currency: string): number {
  if (rule.mode === "percent") return percentPrice(normal, -rule.percent, rounding, currency);
  return Math.min(cents(normal), Math.max(0, cents(normal) - (cents(base) - cents(rule.price)))) / 100;
}

export function variantPrice(pricing: Pricing, id: string, own: number | null, base: number, currency: string): number {
  const rule = pricing.variants?.[id];
  if (!rule) return own ?? base;
  return rule.mode === "manual" ? rule.price : percentPrice(base, rule.percent, pricing.rounding ?? 0, currency);
}

/** The percentage a manual price comes to, with one decimal: 21 000 for 24 000 is 12.5. Negative when it is dearer. */
export const reductionOf = (price: number, normal: number) => (normal > 0 ? Math.round(((normal - price) * 1000) / normal) / 10 : 0);

/** Changing the way a price is set keeps the last amount, or the nearest step of 5 %. */
export function switchMode(rule: Rule, mode: Rule["mode"], amount: number, normal: number, signed = false, most = 100): Rule {
  if (rule.mode === mode) return rule;
  if (mode === "manual") return { mode, price: amount };
  // Halfway between two steps, the smaller reduction: switching never gives away more than was typed.
  const reduction = reductionOf(amount, normal);
  const near = signed ? Math.round(-reduction / 5) * 5 : Math.ceil(reduction / 5 - 0.5) * 5;
  return { mode, percent: signed ? Math.min(100, Math.max(-95, near)) : Math.min(most, Math.max(5, near)) };
}

/** What is left of an offer once the goods, the delivery and the ads are paid. Null when no cost was typed. */
export function marginOf(paid: number, pieces: number, pricing: Pricing): { goods: number; other: number; left: number } | null {
  if (!pricing.cost) return null;
  const goods = cents(pricing.cost) * pieces, other = cents(pricing.other ?? 0);
  return { goods: goods / 100, other: other / 100, left: (cents(paid) - goods - other) / 100 };
}

/** Every price that follows the product's price by percentage, before and after, to show before they are saved. */
export function repriced(pricing: Pricing, from: number, to: number, currency: string): { kind: "variant" | "quantity"; key: string; before: number; after: number }[] {
  const rounding = pricing.rounding ?? 0;
  return [
    ...Object.entries(pricing.variants ?? {}).flatMap(([key, r]) => (r.mode === "percent" ? [{ kind: "variant" as const, key, before: percentPrice(from, r.percent, rounding, currency), after: percentPrice(to, r.percent, rounding, currency) }] : [])),
    ...(pricing.quantity?.on ? pricing.quantity.tiers : []).flatMap((t) => (t.mode === "percent"
      ? [{ kind: "quantity" as const, key: String(t.quantity), before: offerPrice(t, from * t.quantity, from * t.quantity, rounding, currency), after: offerPrice(t, to * t.quantity, to * t.quantity, rounding, currency) }] : [])),
  ].filter((x) => x.before !== x.after);
}

/** Why these settings cannot be saved, or "". The database refuses the same ones. */
export function pricingProblem(pricing: Pricing, base: number): string {
  for (const t of pricing.quantity?.tiers ?? []) {
    if (t.mode === "manual" && !(t.price > 0)) return "Enter a price above 0 for every offer.";
    if (t.mode === "manual" && t.price >= base * t.quantity) return "An offer must cost less than its normal price.";
    if (t.mode === "percent" && t.percent >= 100) return "A whole order cannot be free. Choose 95 % or less.";
  }
  if (Object.values(pricing.variants ?? {}).some((r) => r.mode === "manual" && !(r.price > 0))) return "Enter a price above 0 for every variant.";
  return "";
}
