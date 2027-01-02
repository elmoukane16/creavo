import { notFound } from "next/navigation";
import { ShopCheckout } from "@/components/shop/shop-checkout";
import { shopLabels } from "@/lib/shop/labels";
import { loadShop, loadToken } from "@/lib/shop/load";
import { themeOf } from "@/lib/themes/registry";
import { ThemeCheckout } from "@/components/themes/shared/cart-page";

type Props = { params: Promise<{ shop: string }> };

export async function generateMetadata({ params }: Props) {
  const shop = await loadShop((await params).shop);
  return shop ? { title: shopLabels[shop.language].checkout, robots: { index: false } } : {};
}

export default async function CheckoutPage({ params }: Props) {
  const shop = await loadShop((await params).shop);
  if (!shop) notFound();
  if (themeOf(shop.theme)) return <ThemeCheckout shop={{ slug: shop.slug, currency: shop.currency, language: shop.language, country: shop.country }} token={await loadToken(shop.slug)} />;
  return (
    <div className="mx-auto w-full max-w-xl px-5 pt-7">
      <h1 className="mb-5 text-2xl font-semibold tracking-tight">{shopLabels[shop.language].checkout}</h1>
      <ShopCheckout shop={shop.slug} currency={shop.currency} language={shop.language} token={await loadToken(shop.slug)} />
    </div>
  );
}
