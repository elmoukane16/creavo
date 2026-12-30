import { CURRENCIES } from "./types.ts";

interface Used { currency: string }
interface UsedInStore extends Used { storeId: string | null }

export interface CurrencySources {
  /** Newest first, as listOrders returns them. */
  orders: UsedInStore[];
  stores: (Used & { id: string })[];
  /** Sales pages: what buyers of a store's products actually pay in. */
  pages: UsedInStore[];
  products: Used[];
}

/** The one used most; on a tie, the one that comes first. */
function mostUsed(items: Used[]) {
  const count = new Map<string, number>();
  for (const { currency } of items) count.set(currency, (count.get(currency) ?? 0) + 1);
  return [...count].reduce<[string, number] | null>((best, entry) => (!best || entry[1] > best[1] ? entry : best), null)?.[0];
}

/** The one they all use, or nothing when they differ. */
const shared = (items: Used[]) => (new Set(items.map((i) => i.currency)).size === 1 ? items[0].currency : undefined);

/**
 * The currency a new order or store should start in, and why. There is no fixed fallback: without anything to go by,
 * the merchant chooses.
 *
 * What a store already sells in comes before its settings, because a store that was never set up says USD.
 */
export function suggestCurrency({ orders, stores, pages, products }: CurrencySources, storeId: string | null): { currency: string; reason: string } {
  const found = (currency: string | undefined, reason: string) => (currency ? { currency, reason } : null);
  return (storeId
    ? found(orders.find((o) => o.storeId === storeId)?.currency, "Same as this store's latest order.")
      ?? found(mostUsed(pages.filter((p) => p.storeId === storeId)), "Used on this store's sales pages.")
      ?? found(stores.find((s) => s.id === storeId)?.currency, "From this store's settings.")
    : found(orders[0]?.currency, "Same as your latest order.")
      ?? found(mostUsed(products), "Same as your products.")
      ?? found(shared(stores), "Same as your stores.")
  ) ?? { currency: "", reason: "Choose the currency the buyer pays in." };
}

/** Everything the form can offer: the usual list plus any other currency in use, so an existing one is never replaced. */
export const currencyOptions = (...inUse: string[]) => [...new Set<string>([...CURRENCIES, ...inUse.filter(Boolean)])];
