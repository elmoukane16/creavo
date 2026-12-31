import { notFound } from "next/navigation";
import { ShopCatalog, type CatalogQuery } from "@/components/shop/shop-catalog";
import { shopLabels } from "@/lib/shop/labels";
import { loadShop } from "@/lib/shop/load";

type Props = { params: Promise<{ shop: string }>; searchParams: CatalogQuery };

export async function generateMetadata({ params }: Props) {
  const shop = await loadShop((await params).shop);
  return shop ? { title: shopLabels[shop.language].all } : {};
}

export default async function ProductsPage({ params, searchParams }: Props) {
  const shop = await loadShop((await params).shop);
  if (!shop) notFound();
  return <ShopCatalog shop={shop} title={shopLabels[shop.language].all} query={searchParams} path={`/s/${shop.slug}/products`} />;
}
