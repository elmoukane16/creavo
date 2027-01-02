import { slugify } from "../products/slug.ts";
import type { Product } from "../products/types";
import { PAGE_SECTIONS, type LandingPage } from "./types.ts";

/** A first draft made only from what the merchant already wrote or approved. */
export function draftFrom(product: Product, storeId: string | null, approved: Partial<Pick<LandingPage, "id" | "headline" | "faq">> = {}): LandingPage {
  const id = approved.id ?? crypto.randomUUID();
  return {
    id, productId: product.id, storeId,
    slug: `${slugify(product.name).slice(0, 60).replace(/-+$/, "")}-${id.slice(0, 5)}`,
    title: product.name.slice(0, 120), headline: approved.headline ?? "", description: product.description,
    price: product.price, compareAtPrice: product.compareAtPrice, currency: product.currency,
    benefits: product.benefits, faq: approved.faq ?? [], guarantee: "", deliveryNote: "",
    sections: PAGE_SECTIONS.map((s) => s.id), language: /english/i.test(product.targetLanguage) ? "en" : "fr",
    status: "draft", publishedAt: null,
  };
}

/** A copy to try another opening. It starts as a draft at its own address, so the two are counted apart. */
export function copyOf(page: LandingPage): LandingPage {
  const id = crypto.randomUUID();
  return { ...page, id, slug: `${page.slug.replace(/-[0-9a-f]{5}$/, "").slice(0, 70).replace(/-+$/, "")}-${id.slice(0, 5)}`, status: "draft", publishedAt: null };
}

const filesOf = (page: LandingPage): string[] => [...Object.values(page.cutouts ?? {}).map((c) => c.path), ...(page.blocks ?? []).flatMap((b) => [b.photo, b.video, ...(b.items ?? []).map((i) => i.photo)])].filter((x): x is string => !!x && x.includes("/landing/"));
/** Pictures that go away with a page: its own, unless a copy of the page still shows them. */
export const filesToRemove = (page: LandingPage, others: LandingPage[]): string[] => { const used = new Set(others.filter((o) => o.id !== page.id).flatMap(filesOf)); return [...new Set(filesOf(page))].filter((f) => !used.has(f)); };
