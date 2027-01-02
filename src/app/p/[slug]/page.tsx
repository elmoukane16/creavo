import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { createClient } from "@supabase/supabase-js";
import { CheckoutForm } from "@/components/storefront/checkout-form";
import { PageView } from "@/components/storefront/page-view";
import { arrivalScript, placeOf } from "@/lib/storefront/source";
import type { PublicPage } from "@/lib/storefront/types";
import { supabaseEnabled, supabaseKey, supabaseUrl } from "@/lib/supabase/env";

// Always current: publishing, unpublishing and price changes take effect at once.
export const dynamic = "force-dynamic";
export const viewport: Viewport = { themeColor: "#FFFFFF" };

/** Read as an anonymous visitor, even when the merchant is signed in. */
const load = cache(async (slug: string) => {
  if (!supabaseEnabled) return null;
  const db = createClient(supabaseUrl, supabaseKey, { auth: { persistSession: false, autoRefreshToken: false } });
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
  const found = await load((await params).slug);
  if (!found) return { title: "Page not found" };
  const { page } = found;
  const description = page.headline || page.description.slice(0, 160);
  return { title: { absolute: page.title }, description, openGraph: { title: page.title, description, siteName: page.storeName || page.title } };
}

export default async function PublicProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const found = await load((await params).slug);
  if (!found) notFound();
  const { page, images, token } = found;
  return (
    <main data-storefront-page className="min-h-dvh bg-cream">
      <script dangerouslySetInnerHTML={{ __html: arrivalScript(placeOf(page.slug, page.shop)) }} />
      <PageView page={page} images={images} storeName={page.storeName}>
        <CheckoutForm slug={page.slug} price={Number(page.price)} currency={page.currency} language={page.language} token={token} shop={page.shop} />
      </PageView>
    </main>
  );
}
