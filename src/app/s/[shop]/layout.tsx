import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { arrivalScript } from "@/lib/storefront/source";
import { CartProvider } from "@/components/shop/cart-provider";
import { ShopFrame } from "@/components/shop/shop-frame";
import { mediaUrl } from "@/lib/shop/links";
import { loadShop } from "@/lib/shop/load";
import { themeOf } from "@/lib/themes/registry";
import { ThemeFrame } from "@/components/themes/theme-frame";

// Always current: publishing, hiding and price changes take effect at once.
export const dynamic = "force-dynamic";
type Props = { params: Promise<{ shop: string }> };

export async function generateViewport({ params }: Props): Promise<Viewport> {
  return { themeColor: themeOf((await loadShop((await params).shop))?.theme)?.bar ?? "#FFFFFF" };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const shop = await loadShop((await params).shop);
  if (!shop) return { title: { absolute: "Shop closed" }, robots: { index: false } };
  const description = shop.tagline || shop.about.slice(0, 160);
  return {
    title: { absolute: shop.name, template: `%s · ${shop.name}` }, description,
    openGraph: { title: shop.name, description, siteName: shop.name, ...(shop.coverPath && { images: [mediaUrl(shop.coverPath)] }) },
  };
}

export default async function ShopLayout({ params, children }: Props & { children: React.ReactNode }) {
  const shop = await loadShop((await params).shop);
  if (!shop) notFound();
  const theme = themeOf(shop.theme);
  return <CartProvider slug={shop.slug}><script dangerouslySetInnerHTML={{ __html: arrivalScript(`s-${shop.slug}`) }} /><div data-storefront-page className="flex min-h-dvh flex-col [&>*]:flex-1">{theme ? <ThemeFrame shop={shop} theme={theme}>{children}</ThemeFrame> : <ShopFrame shop={shop}>{children}</ShopFrame>}</div></CartProvider>;
}
