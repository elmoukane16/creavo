import type { Block, Cut, LandingTemplate } from "../landing/blocks";
import type { Credit } from "../landing/stock";
import type { Proposal } from "../landing/writer";
import type { Palette } from "../landing/palette";
import type { Voice } from "../landing/words";
import type { ThemeId } from "../themes/registry";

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
  /** Empty or missing: a page from before, with its own price and design. Otherwise it sells at its shop's price. */
  template?: LandingTemplate; style?: ThemeId; blocks?: Block[]; voice?: Voice; palette?: Palette; cutouts?: Record<string, Cut>; shareTitle?: string; sharePhoto?: string;
  /** What the AI proposed, until the merchant keeps or leaves it. */ proposal?: Proposal | null; /** Author and source of stock photos, by file. */ credits?: Record<string, Credit>;
}

export interface PublicPage extends PageContent {
  productName: string;
  storeName: string;
  /** The shop this page belongs to, so its pages share the ad a buyer came from. Missing until migration 0017. */
  shop?: string;
  images: string[];
}
