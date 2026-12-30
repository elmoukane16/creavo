export const PAGE_SECTIONS = [
  { id: "gallery", label: "Photo gallery" },
  { id: "benefits", label: "Benefits" },
  { id: "description", label: "Description" },
  { id: "faq", label: "Questions and answers" },
  { id: "guarantee", label: "Guarantee" },
] as const;

export const PAGE_LANGUAGES = [{ id: "fr", label: "French" }, { id: "en", label: "English" }] as const;
export type PageLanguage = (typeof PAGE_LANGUAGES)[number]["id"];

export interface Faq { q: string; a: string }

/** What the page shows. Shared by the editor preview and the public page. */
export interface PageContent {
  slug: string;
  title: string;
  headline: string;
  description: string;
  price: number;
  compareAtPrice: number | null;
  currency: string;
  benefits: string[];
  faq: Faq[];
  guarantee: string;
  deliveryNote: string;
  sections: string[];
  language: PageLanguage;
}

export interface LandingPage extends PageContent {
  id: string;
  productId: string;
  storeId: string | null;
  status: "draft" | "published";
  publishedAt: string | null;
}

export interface PublicPage extends PageContent {
  productName: string;
  storeName: string;
  images: string[];
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  city: string;
  address: string;
  createdAt: string;
}
