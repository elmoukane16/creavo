import type { Metadata } from "next";
import { createClient } from "@supabase/supabase-js";
import { LandingFrame } from "@/components/themes/landing/landing-frame";
import { ReviewForm, type ReviewAsk } from "@/components/reviews/review-form";
import { supabaseEnabled, supabaseKey, supabaseUrl } from "@/lib/supabase/env";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: { absolute: "Votre avis" }, robots: { index: false, follow: false }, referrer: "no-referrer" };

/** Opened from the link a merchant sends after a delivery. One link, one order, one review. */
export default async function ReviewPage({ params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  let ask: ReviewAsk | null = null;
  if (supabaseEnabled && /^[0-9a-f-]{36}$/.test(key)) {
    const { data } = await createClient(supabaseUrl, supabaseKey, { auth: { persistSession: false, autoRefreshToken: false } }).rpc("public_review", { p_key: key });
    ask = data as ReviewAsk | null;
  }
  return <main data-storefront-page className="min-h-dvh"><LandingFrame style="pousse" language={ask?.language ?? "fr"}><div className="t-landing t-page min-h-dvh px-4 py-8"><div className="mx-auto max-w-md"><ReviewForm link={key} ask={ask} /></div></div></LandingFrame></main>;
}
