import type { PublicShop, ShopCard, ShopProduct } from "@/lib/shop/types";
import { safeTint, type Theme } from "@/lib/themes/registry";
import { Home } from "./shared/home";
import { ProductPage } from "./shared/product";

/** Every theme uses the same pages; its look and its colours make the difference. */
export const ThemeHome = (props: { shop: PublicShop; theme: Theme; featured: ShopCard[]; newest: ShopCard[] }) => <Home {...props} />;
export const ThemeProduct = ({ shop, theme, product }: { shop: PublicShop; theme: Theme; product: ShopProduct }) => <ProductPage shop={shop} product={product} look={theme.look} tint={safeTint(product.photos?.[0]?.edge, theme)} />;
