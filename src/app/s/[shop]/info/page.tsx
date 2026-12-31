import { notFound } from "next/navigation";
import { ShopInfo } from "@/components/shop/shop-info";
import { shopLabels } from "@/lib/shop/labels";
import { loadShop } from "@/lib/shop/load";

type Props = { params: Promise<{ shop: string }> };

export async function generateMetadata({ params }: Props) {
  const shop = await loadShop((await params).shop);
  return shop ? { title: shopLabels[shop.language].info } : {};
}

export default async function InfoPage({ params }: Props) {
  const shop = await loadShop((await params).shop);
  if (!shop) notFound();
  return <ShopInfo shop={shop} />;
}
