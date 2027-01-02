import Link from "next/link";
import "./theme.css";
import { ContactLinks } from "@/components/shop/contact-links";
import { shopLabels } from "@/lib/shop/labels";
import type { PublicShop } from "@/lib/shop/types";
import type { Theme } from "@/lib/themes/registry";
import { themeLabels } from "@/lib/shop/labels-theme";
import { fontsOf } from "./fonts";
import { TabBar, TopBar } from "./shared/top-bar";

/** Header and footer around every page of a shop with a theme. Sizes follow the shop's own width, so the builder's phone preview is true. */
export function ThemeFrame({ shop, theme, children }: { shop: PublicShop; theme: Theme; children: React.ReactNode }) {
  const t = shopLabels[shop.language];
  return (
    <div data-theme="storefront" data-shop-theme={theme.id} lang={shop.language} style={{ "--shop": "var(--ink)" } as React.CSSProperties} className={`${fontsOf(theme.id)} t-page t-page-strong @container flex min-h-full flex-col`}>
      {theme.look.strip && <p className="bg-(image:--t-dark) px-4 py-1.5 text-center text-sm text-white">{themeLabels[shop.language].strip}</p>}
      <TopBar shop={shop} />
      <main className="flex-1">{children}</main>
      <footer className="mx-auto mt-12 grid w-full max-w-6xl gap-6 px-5 pb-8 text-sm @3xl:grid-cols-3 @3xl:px-8">
        <div><p className="font-semibold">{shop.name}</p>{shop.tagline && <p className="mt-1">{shop.tagline}</p>}</div>
        <div><p className="font-semibold">{t.contact}</p><ContactLinks shop={shop} /></div>
        <div><p className="font-semibold">{t.cod}</p><Link href={`/s/${shop.slug}/info`} prefetch={false} className="t-link flex min-h-11 items-center">{t.info}</Link></div>
      </footer>
      <TabBar shop={shop} />
    </div>
  );
}
