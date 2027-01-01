"use client";

import * as React from "react";
import Link from "next/link";
import { ShoppingCart } from "lucide-react";
import { shopLabels } from "@/lib/shop/labels";
import type { PageLanguage } from "@/lib/storefront/types";
import { useCart } from "./cart-provider";
import { shopButton } from "./shop-home";
import { Stepper } from "./stepper";

export function AddToCart({ id, name, shop, language }: { id: string; name: string; shop: string; language: PageLanguage }) {
  const t = shopLabels[language];
  const cart = useCart();
  const [quantity, setQuantity] = React.useState(1);
  const [message, setMessage] = React.useState("");
  return (
    <div className="mt-6 space-y-4">
      <Stepper value={quantity} onChange={setQuantity} language={language} name={name} />
      <button type="button" className={`${shopButton} w-full`} onClick={() => setMessage(!id ? t.choose : cart.add(id, quantity) ? t.added : t.full)}><ShoppingCart className="size-5" /> {t.add}</button>
      <div role="status">
        {message && <p className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-cream px-4 py-2 text-sm font-medium">{message} {message !== t.choose && <Link href={`/s/${shop}/cart`} prefetch={false} className="flex min-h-11 items-center underline underline-offset-4">{t.viewCart}</Link>}</p>}
      </div>
      {!cart.kept && <p className="text-sm text-muted">{t.notSaved}</p>}
    </div>
  );
}
