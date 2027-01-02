import type { PublicShop, ShopCard, ShopProduct } from "@/lib/shop/types";
import { safeTint, type Theme, type ThemeId } from "@/lib/themes/registry";
import { PousseHome } from "./pousse/home";
import { PousseProduct } from "./pousse/product";

/** The two pages whose layout is each theme's own. Cart, order form and thank-you page are shared and take the theme's colours. */
type Pages = { Home: typeof PousseHome; Product: typeof PousseProduct };
const PAGES: Partial<Record<ThemeId, Pages>> & { pousse: Pages } = { pousse: { Home: PousseHome, Product: PousseProduct } };

export function ThemeHome(props: { shop: PublicShop; theme: Theme; featured: ShopCard[]; newest: ShopCard[] }) {
  const { Home } = PAGES[props.theme.id] ?? PAGES.pousse;
  return <Home {...props} />;
}
export function ThemeProduct({ shop, theme, product }: { shop: PublicShop; theme: Theme; product: ShopProduct }) {
  const { Product } = PAGES[theme.id] ?? PAGES.pousse;
  return <Product shop={shop} product={product} tint={safeTint(product.photos?.[0]?.edge, theme)} />;
}
