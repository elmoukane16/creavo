"use client";

import * as React from "react";
import { Check, Star } from "lucide-react";
import type { PageLanguage } from "@/lib/storefront/types";
import { browserClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

export interface ReviewAsk { shop: string; language: PageLanguage; done: boolean; firstName: string; city: string; products: { id: string; name: string }[] }
const TEXT = {
  fr: { title: "Alors, il est comment ?", closed: "Ce lien ne fonctionne plus.", thanks: "Merci, c’est noté.", product: "Votre avis sur", stars: "Votre note", star: (n: number) => `${n} sur 5`, words: "Avec vos mots", name: "Prénom", city: "Ville (facultatif)", consent: "J’accepte que mon prénom, ma ville et mon avis soient affichés.", send: "Envoyer mon avis", bad: "Il manque la note, quelques mots ou votre prénom.", failed: "L’avis n’a pas pu être envoyé. Réessayez." },
  en: { title: "So, how is it?", closed: "This link no longer works.", thanks: "Thank you, we have it.", product: "Your review of", stars: "Your score", star: (n: number) => `${n} out of 5`, words: "In your own words", name: "First name", city: "City (optional)", consent: "I agree that my first name, my city and my review are shown.", send: "Send my review", bad: "The score, a few words or your first name is missing.", failed: "The review could not be sent. Try again." },
};

export function ReviewForm({ link, ask }: { link: string; ask: ReviewAsk | null }) {
  const t = TEXT[ask?.language ?? "fr"];
  const [product, setProduct] = React.useState(ask?.products[0]?.id ?? "");
  const [rating, setRating] = React.useState(0);
  const [done, setDone] = React.useState(!!ask?.done);
  const [error, setError] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  if (!ask || !ask.products.length) return <h1 className="py-20 text-center text-2xl font-semibold">{t.closed}</h1>;
  if (done) return <div role="status" className="py-20 text-center"><span className="mx-auto grid size-16 place-items-center rounded-full bg-[var(--ink)] text-white"><Check aria-hidden className="size-8" /></span><h1 className="mt-5 text-2xl font-semibold">{t.thanks}</h1><p className="mt-2">{ask.shop}</p></div>;
  async function send(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const d = new FormData(e.currentTarget), text = (k: string) => String(d.get(k) ?? "").trim();
    if (!rating) return setError(t.bad);
    setBusy(true); setError("");
    const { data, error: failure } = await browserClient().rpc("leave_review", { p_key: link, p_product: product, p_rating: rating, p_body: text("body"), p_name: text("name"), p_city: text("city"), p_consent: d.get("consent") === "on" });
    setBusy(false);
    const answer = data as { done?: boolean; error?: string } | null;
    if (!failure && answer?.done) setDone(true); else setError(answer?.error === "invalid" || answer?.error === "consent" ? t.bad : answer?.error === "closed" ? t.closed : t.failed);
  }
  return (
    <form method="post" onSubmit={send} className="space-y-5">
      <div><h1 className="text-3xl font-semibold tracking-tight">{t.title}</h1><p className="mt-1">{t.product} <strong>{ask.products.find((p) => p.id === product)?.name}</strong>, {ask.shop}</p></div>
      {ask.products.length > 1 && <div role="radiogroup" aria-label={t.product} className="flex flex-wrap gap-2">{ask.products.map((p) => <label key={p.id} className="t-choice rounded-full px-4"><input type="radio" name="product" checked={product === p.id} onChange={() => setProduct(p.id)} />{p.name}</label>)}</div>}
      <fieldset><legend className="mb-1 font-semibold">{t.stars}</legend><div className="flex gap-1">{[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" aria-label={t.star(n)} aria-pressed={rating === n} onClick={() => setRating(n)} className="grid size-12 place-items-center"><Star className={cn("size-9", n <= rating && "fill-current")} /></button>)}</div></fieldset>
      <div><label htmlFor="body" className="mb-1.5 block font-semibold">{t.words}</label><textarea id="body" name="body" required minLength={2} maxLength={600} rows={4} className="w-full rounded-2xl border border-[var(--field-line)] bg-white p-3.5" /></div>
      <div className="t-field"><input id="name" name="name" required maxLength={40} placeholder=" " defaultValue={ask.firstName} autoComplete="given-name" /><label htmlFor="name">{t.name}</label></div>
      <div className="t-field"><input id="city" name="city" maxLength={80} placeholder=" " defaultValue={ask.city} /><label htmlFor="city">{t.city}</label></div>
      <label className="flex items-start gap-3"><input type="checkbox" name="consent" required className="mt-1 size-5 shrink-0" />{t.consent}</label>
      {error && <p role="alert" className="rounded-2xl bg-white px-4 py-3 font-medium text-danger">{error}</p>}
      <button type="submit" disabled={busy} className="t-btn min-h-14 w-full text-lg">{busy ? "…" : t.send}</button>
    </form>
  );
}
