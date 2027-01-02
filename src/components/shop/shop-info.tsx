import { shopLabels } from "@/lib/shop/labels";
import type { PublicShop } from "@/lib/shop/types";
import { labels } from "@/lib/storefront/labels";
import { promises, wordsOf } from "@/lib/landing/words";
import { ContactLinks } from "./contact-links";

export function ShopInfo({ shop }: { shop: PublicShop }) {
  const t = shopLabels[shop.language], w = wordsOf(shop.language);
  const part = (title: string, body: React.ReactNode) => <section className="mt-8"><h2 className="mb-2 text-lg font-semibold">{title}</h2>{body}</section>;
  const text = (value: string) => <p className="whitespace-pre-line text-muted">{value}</p>;
  return (
    <div className="mx-auto w-full max-w-2xl px-5 pt-7">
      <h1 className="text-2xl font-semibold tracking-tight">{t.info}</h1>
      {part(t.delivery, text(shop.deliveryNote))}
      {part(t.cod, text(labels[shop.language].codNote))}
      {part(t.returns, text(shop.returnsNote))}
      {shop.theme && promises(shop.guarantee, w).length > 0 && part(w.terms, text(promises(shop.guarantee, w).join("\n")))}
      {part(t.contact, <ContactLinks shop={shop} />)}
    </div>
  );
}
