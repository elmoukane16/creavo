"use client";

import * as React from "react";
import { noteSource } from "@/lib/storefront/source";
import { addToCart, cartKey, parseCart, putInCart, setQuantity, type CartLine } from "@/lib/shop/cart";

interface CartValue {
  /** null until the browser's cart has been read, so the server and the first paint agree. */
  lines: CartLine[] | null;
  /** False when the browser refuses to store anything. */
  kept: boolean;
  /** Returns false when the cart is full. */
  add: (id: string, quantity: number, from?: string) => boolean;
  /** Replaces what the cart holds of one product. Returns false when the cart is full. */
  put: (ofProduct: string[], chosen: CartLine[]) => boolean;
  change: (id: string, quantity: number) => void;
  drop: (ids: string[]) => void;
  clear: () => void;
}

const CartContext = React.createContext<CartValue | null>(null);

export function CartProvider({ slug, children }: { slug: string; children: React.ReactNode }) {
  const key = cartKey(slug);
  // The ad this buyer came from, noted on whichever page of the shop they open first.
  React.useEffect(() => noteSource(`s-${slug}`), [slug]);
  const [lines, setLines] = React.useState<CartLine[] | null>(null);
  const [kept, setKept] = React.useState(true);

  React.useEffect(() => {
    const read = () => { try { setLines(parseCart(localStorage.getItem(key))); } catch { setLines((l) => l ?? []); setKept(false); } };
    read();
    // The same shop open in another tab shares this cart.
    const onStorage = (e: StorageEvent) => { if (e.key === key || e.key === null) read(); };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [key]);

  const value = React.useMemo<CartValue>(() => {
    const save = (next: CartLine[]) => {
      setLines(next);
      try { localStorage.setItem(key, JSON.stringify(next)); } catch { setKept(false); }
    };
    // A tap before the stored cart was read must add to it, not replace it.
    const stored = () => { try { return parseCart(localStorage.getItem(key)); } catch { return []; } };
    const current = lines ?? (typeof window === "undefined" ? [] : stored());
    return {
      lines, kept,
      add(id, quantity, from) { const r = addToCart(current, id, quantity, from); if (!r.full) save(r.lines); return !r.full; },
      put(ofProduct, chosen) { const next = putInCart(current, ofProduct, chosen); if (next) save(next); return next !== null; },
      change: (id, quantity) => save(setQuantity(current, id, quantity)),
      drop: (ids) => save(current.filter((l) => !ids.includes(l.id))),
      clear: () => save([]),
    };
  }, [key, kept, lines]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartValue {
  const cart = React.useContext(CartContext);
  if (!cart) throw new Error("useCart needs a CartProvider");
  return cart;
}
