import Link from "next/link";
import { shopLabels } from "@/lib/shop/labels";
import { loadProducts, SHOP_PAGE_SIZE, SORTS, type Sort } from "@/lib/shop/load";
import type { PublicShop } from "@/lib/shop/types";
import { ProductGrid } from "./product-grid";
import { Cards } from "@/components/themes/shared/cards";
import { themeOf } from "@/lib/themes/registry";
import { SortForm } from "./sort-form";

export type CatalogQuery = Promise<Record<string, string | string[] | undefined>>;

export async function ShopCatalog({ shop, title, category, query, path }: { shop: PublicShop; title: string; category?: string; query: CatalogQuery; path: string }) {
  const t = shopLabels[shop.language];
  const q = await query;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
  const search = one(q.q).trim().slice(0, 80);
  const sort = SORTS.find((s) => s === one(q.sort)) ?? "featured";
  const wanted = /^\d{1,4}$/.test(one(q.page)) ? Math.max(1, Number(one(q.page))) : 1;
  let page = wanted;
  let { total, products } = await loadProducts(shop.slug, { category, search, sort, page });
  const pages = Math.max(1, Math.ceil(total / SHOP_PAGE_SIZE));
  // An old link to a page that no longer exists shows the last one.
  if (page > pages) { page = pages; ({ total, products } = await loadProducts(shop.slug, { category, search, sort, page })); }

  const link = (n: number) => `${path}?${new URLSearchParams({ ...(search && { q: search }), ...(sort !== "featured" && { sort }), ...(n > 1 && { page: String(n) }) })}`;
  const move = "flex min-h-11 items-center rounded-lg border border-muted/50 px-4 text-sm font-medium hover:border-ink";
  return (
    <div data-plain className="mx-auto w-full max-w-6xl px-4 pt-7 @3xl:px-8">
      <h1 className="text-2xl font-semibold tracking-tight @3xl:text-3xl">{search ? `“${search}”` : title}</h1>
      <div className="mb-5 mt-2 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">{t.results(total)}</p>
        <SortForm key={sort} label={t.sort} button={t.searchButton} value={sort} options={SORTS.map((s: Sort) => ({ id: s, label: t.sorts[s] }))} search={search} />
      </div>
      {products.length === 0
        ? <p className="py-14 text-center text-muted">{t.none} {search && <Link href={`/s/${shop.slug}/products`} prefetch={false} className="underline underline-offset-4">{t.all}</Link>}</p>
        : themeOf(shop.theme) ? <Cards shop={{ slug: shop.slug, currency: shop.currency, language: shop.language }} products={products} eager={4} />
        : <ProductGrid shop={shop} products={products} eager={4} />}
      {pages > 1 && (
        <nav aria-label={t.page(page, pages)} className="mt-10 flex items-center justify-center gap-4">
          {page > 1 && <Link href={link(page - 1)} prefetch={false} rel="prev" className={move}>{t.previous}</Link>}
          <span className="text-sm text-muted">{t.page(page, pages)}</span>
          {page < pages && <Link href={link(page + 1)} prefetch={false} rel="next" className={move}>{t.next}</Link>}
        </nav>
      )}
    </div>
  );
}
