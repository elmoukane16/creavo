import { notFound } from "next/navigation";
import { SavedPage } from "@/components/themes/shared/saved-page";
import { themeLabels } from "@/lib/shop/labels-theme";
import { loadShop } from "@/lib/shop/load";
import { themeOf } from "@/lib/themes/registry";

type Props = { params: Promise<{ shop: string }> };

export async function generateMetadata({ params }: Props) {
  const shop = await loadShop((await params).shop);
  return shop ? { title: themeLabels[shop.language].saved, robots: { index: false } } : {};
}

export default async function SavedProductsPage({ params }: Props) {
  const shop = await loadShop((await params).shop);
  if (!shop || !themeOf(shop.theme)) notFound();
  return <SavedPage shop={{ slug: shop.slug, currency: shop.currency, language: shop.language, country: shop.country }} />;
}
