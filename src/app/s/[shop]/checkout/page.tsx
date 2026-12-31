import { notFound } from "next/navigation";
import { ShopCheckout } from "@/components/shop/shop-checkout";
import { shopLabels } from "@/lib/shop/labels";
import { loadShop, loadToken } from "@/lib/shop/load";

type Props = { params: Promise<{ shop: string }> };

export async function generateMetadata({ params }: Props) {
  const shop = await loadShop((await params).shop);
  return shop ? { title: shopLabels[shop.language].checkout, robots: { index: false } } : {};
}

export default async function CheckoutPage({ params }: Props) {
  const shop = await loadShop((await params).shop);
  if (!shop) notFound();
  return (
    <div className="mx-auto w-full max-w-xl px-5 pt-7">
      <h1 className="mb-5 text-2xl font-semibold tracking-tight">{shopLabels[shop.language].checkout}</h1>
      <ShopCheckout shop={shop.slug} currency={shop.currency} language={shop.language} token={await loadToken(shop.slug)} />
    </div>
  );
}
