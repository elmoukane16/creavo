import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProductView } from "@/components/shop/product-view";
import { mediaUrl } from "@/lib/shop/links";
import { loadProduct, loadShop } from "@/lib/shop/load";
import { themeOf } from "@/lib/themes/registry";
import { ThemeProduct } from "@/components/themes/pages";

type Props = { params: Promise<{ shop: string; product: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { shop, product } = await params;
  const p = await loadProduct(shop, product);
  if (!p) return {};
  const description = p.description.slice(0, 160);
  return { title: p.name, description, openGraph: { title: p.name, description, images: p.images.slice(0, 1).map(mediaUrl) } };
}

export default async function ProductPage({ params }: Props) {
  const { shop: slug, product: wanted } = await params;
  const [shop, product] = await Promise.all([loadShop(slug), loadProduct(slug, wanted)]);
  if (!shop || !product) notFound();
  const theme = themeOf(shop.theme);
  if (theme) return <ThemeProduct shop={shop} theme={theme} product={product} />;
  return <ProductView shop={shop} product={product} />;
}
