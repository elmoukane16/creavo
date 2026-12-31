import { notFound } from "next/navigation";
import { ShopCatalog, type CatalogQuery } from "@/components/shop/shop-catalog";
import { categoryName, categorySlug } from "@/lib/shop/labels";
import { loadShop } from "@/lib/shop/load";

type Props = { params: Promise<{ shop: string; category: string }>; searchParams: CatalogQuery };

async function find(params: Props["params"]) {
  const { shop: slug, category: wanted } = await params;
  const shop = await loadShop(slug);
  const category = shop?.categories.find((c) => categorySlug(c) === wanted);
  return shop && category ? { shop, category } : null;
}

export async function generateMetadata({ params }: Props) {
  const found = await find(params);
  return found ? { title: categoryName(found.category, found.shop.language) } : {};
}

export default async function CategoryPage({ params, searchParams }: Props) {
  const found = await find(params);
  if (!found) notFound();
  const { shop, category } = found;
  return <ShopCatalog shop={shop} category={category} title={categoryName(category, shop.language)} query={searchParams} path={`/s/${shop.slug}/c/${categorySlug(category)}`} />;
}
