import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { createClient } from "@supabase/supabase-js";
import { CheckoutForm } from "@/components/storefront/checkout-form";
import { PageView } from "@/components/storefront/page-view";
import { Visit } from "@/components/storefront/visit";
import { Landing } from "@/components/themes/landing/landing";
import { LandingFrame } from "@/components/themes/landing/landing-frame";
import type { PublicLanding } from "@/lib/landing/blocks";
import { mediaUrl } from "@/lib/shop/links";
import { themeOf } from "@/lib/themes/registry";
import { arrivalScript, placeOf } from "@/lib/storefront/source";
import type { PublicPage } from "@/lib/storefront/types";
import { supabaseEnabled, supabaseKey, supabaseUrl } from "@/lib/supabase/env";

// Always current: publishing, unpublishing and price changes take effect at once.
export const dynamic = "force-dynamic";
export const viewport: Viewport = { themeColor: "#FFFFFF" };

const visitor = () => createClient(supabaseUrl, supabaseKey, { auth: { persistSession: false, autoRefreshToken: false } });
/** A page of the new kind, or null for an earlier one, which keeps its own design below. */
const loadLanding = cache(async (slug: string) => {
  if (!supabaseEnabled) return null;
  const db = visitor();
  const { data } = await db.rpc("public_landing", { p_page: slug });
  const page = data as PublicLanding | null;
  if (!page || !themeOf(page.style)) return null;
  const { data: token } = await db.rpc("shop_checkout_token", { p_slug: page.shop.slug });
  return { page, token: typeof token === "string" ? token : "" };
});

/** Read as an anonymous visitor, even when the merchant is signed in. */
const load = cache(async (slug: string) => {
  if (!supabaseEnabled) return null;
  const db = visitor();
  const { data, error } = await db.rpc("public_page", { p_slug: slug });
  if (error) throw new Error("Could not load this page.");
  if (!data) return null;
  const page = data as PublicPage;
  let images: string[] = [];
  if (page.images.length) {
    const { data: links } = await db.storage.from("product-images").createSignedUrls(page.images, 60 * 60 * 24);
    images = (links ?? []).flatMap((l) => (l.signedUrl ? [l.signedUrl] : []));
  }
  const { data: token } = await db.rpc("checkout_token", { p_slug: slug });
  return { page, images, token: typeof token === "string" ? token : "" };
});

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const landing = (await loadLanding(slug))?.page;
  if (landing) {
    const description = landing.blocks.find((b) => b.type === "hero")?.text || landing.product.description.slice(0, 160);
    return { title: { absolute: landing.title }, description, openGraph: { title: landing.shareTitle, description, siteName: landing.shop.name, ...(landing.sharePhoto && { images: [mediaUrl(landing.sharePhoto)] }) } };
  }
  const found = await load(slug);
  if (!found) return { title: "Page not found" };
  const { page } = found;
  const description = page.headline || page.description.slice(0, 160);
  return { title: { absolute: page.title }, description, openGraph: { title: page.title, description, siteName: page.storeName || page.title } };
}

export default async function PublicProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const landing = await loadLanding(slug);
  if (landing) {
    const { page, token } = landing, place = placeOf(page.slug, page.shop.slug);
    return (
      <main data-storefront-page className="min-h-dvh">
        <script dangerouslySetInnerHTML={{ __html: arrivalScript(place) }} />
        <Visit page={page.slug} place={place} />
        <LandingFrame style={page.style} language={page.language}><Landing page={page} token={token} /></LandingFrame>
      </main>
    );
  }
  const found = await load(slug);
  if (!found) notFound();
  const { page, images, token } = found;
  return (
    <main data-storefront-page className="min-h-dvh bg-cream">
      <script dangerouslySetInnerHTML={{ __html: arrivalScript(placeOf(page.slug, page.shop)) }} />
      <Visit page={page.slug} place={placeOf(page.slug, page.shop)} />
      <PageView page={page} images={images} storeName={page.storeName}>
        <CheckoutForm slug={page.slug} price={Number(page.price)} currency={page.currency} language={page.language} token={token} shop={page.shop} />
      </PageView>
    </main>
  );
}
