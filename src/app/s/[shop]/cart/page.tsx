import { notFound } from "next/navigation";
import { CartView } from "@/components/shop/cart-view";
import { shopLabels } from "@/lib/shop/labels";
import { loadShop } from "@/lib/shop/load";
import { themeOf } from "@/lib/themes/registry";
import { ThemeCart } from "@/components/themes/shared/cart-page";

type Props = { params: Promise<{ shop: string }> };

export async function generateMetadata({ params }: Props) {
  const shop = await loadShop((await params).shop);
  return shop ? { title: shopLabels[shop.language].cart, robots: { index: false } } : {};
}

export default async function CartPage({ params }: Props) {
  const shop = await loadShop((await params).shop);
  if (!shop) notFound();
  if (themeOf(shop.theme)) return <ThemeCart shop={{ slug: shop.slug, currency: shop.currency, language: shop.language, country: shop.country }} />;
  return (
    <div className="mx-auto w-full max-w-xl px-5 pt-7">
      <h1 className="mb-5 text-2xl font-semibold tracking-tight">{shopLabels[shop.language].cart}</h1>
      <CartView shop={shop.slug} currency={shop.currency} language={shop.language} />
    </div>
  );
}
