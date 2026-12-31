"use client";

import Link from "next/link";
import { ShoppingCart } from "lucide-react";
import { cartCount } from "@/lib/shop/cart";
import { useCart } from "./cart-provider";

export function CartLink({ href, label }: { href: string; label: string }) {
  const count = cartCount(useCart().lines ?? []);
  return (
    <Link href={href} prefetch={false} aria-label={`${label} (${count})`} className="relative grid size-11 shrink-0 place-items-center rounded-lg hover:bg-cream">
      <ShoppingCart className="size-5" />
      {count > 0 && <span aria-hidden className="absolute right-0 top-0 grid h-5 min-w-5 place-items-center rounded-full bg-[var(--shop)] px-1 text-[11px] font-semibold text-white tabular-nums">{count}</span>}
    </Link>
  );
}
