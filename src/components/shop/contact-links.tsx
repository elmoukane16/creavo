import { whatsappLink } from "@/lib/crm/summary";
import { shopLabels } from "@/lib/shop/labels";
import { telLink } from "@/lib/shop/links";
import type { PublicShop } from "@/lib/shop/types";

export function ContactLinks({ shop }: { shop: PublicShop }) {
  const link = "flex min-h-11 items-center underline underline-offset-4";
  const chat = whatsappLink(shop.whatsapp);
  return (
    <>
      {shop.phone && <a href={telLink(shop.phone)} className={link}>{shopLabels[shop.language].phone}: {shop.phone}</a>}
      {chat && <a href={chat} target="_blank" rel="noreferrer" className={link}>WhatsApp: {shop.whatsapp}</a>}
    </>
  );
}
