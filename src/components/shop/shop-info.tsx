import { shopLabels } from "@/lib/shop/labels";
import { telLink, whatsappLink } from "@/lib/shop/links";
import type { PublicShop } from "@/lib/shop/types";
import { labels } from "@/lib/storefront/labels";

export function ShopInfo({ shop }: { shop: PublicShop }) {
  const t = shopLabels[shop.language];
  const link = "flex min-h-11 items-center underline underline-offset-4";
  const part = (title: string, body: React.ReactNode) => <section className="mt-8"><h2 className="mb-2 text-lg font-semibold">{title}</h2>{body}</section>;
  const text = (value: string) => <p className="whitespace-pre-line text-muted">{value}</p>;
  return (
    <div className="mx-auto w-full max-w-2xl px-5 pt-7">
      <h1 className="text-2xl font-semibold tracking-tight">{t.info}</h1>
      {part(t.delivery, text(shop.deliveryNote))}
      {part(t.cod, text(labels[shop.language].codNote))}
      {part(t.returns, text(shop.returnsNote))}
      {part(t.contact, <>
        {shop.phone && <a href={telLink(shop.phone)} className={link}>{t.phone}: {shop.phone}</a>}
        {shop.whatsapp && <a href={whatsappLink(shop.whatsapp)} target="_blank" rel="noreferrer" className={link}>WhatsApp: {shop.whatsapp}</a>}
      </>)}
    </div>
  );
}
