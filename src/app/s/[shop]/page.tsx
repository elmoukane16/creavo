import { notFound } from "next/navigation";
import { ShopHome } from "@/components/shop/shop-home";
import { loadProducts, loadShop } from "@/lib/shop/load";
import { themeOf } from "@/lib/themes/registry";
import { ThemeHome } from "@/components/themes/pages";

export default async function ShopHomePage({ params }: { params: Promise<{ shop: string }> }) {
  const shop = await loadShop((await params).shop);
  if (!shop) notFound();
  const [featured, newest] = await Promise.all([
    shop.sections.includes("featured") ? loadProducts(shop.slug, { featured: true, size: 8 }) : null,
    shop.sections.includes("newest") ? loadProducts(shop.slug, { sort: "newest", size: 8 }) : null,
  ]);
  const theme = themeOf(shop.theme);
  if (theme) return <ThemeHome shop={shop} theme={theme} featured={featured?.products ?? []} newest={newest?.products ?? []} />;
  return <ShopHome shop={shop} featured={featured?.products ?? []} newest={newest?.products ?? []} />;
}
