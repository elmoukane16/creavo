"use client";

import * as React from "react";
import { CheckCircle2 } from "lucide-react";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { labels } from "@/lib/storefront/labels";
import type { PageLanguage } from "@/lib/storefront/types";
import { browserClient } from "@/lib/supabase/client";
import { formatCurrency } from "@/lib/utils";

export function CheckoutForm({ slug, price, currency, language, token = "", preview }: {
  slug: string; price: number; currency: string; language: PageLanguage;
  /** Signed by the database when the page was rendered; it times the submission. */
  token?: string; preview?: boolean;
}) {
  const t = labels[language];
  const [quantity, setQuantity] = React.useState(1);
  const [sending, setSending] = React.useState(false);
  const [error, setError] = React.useState("");
  const [done, setDone] = React.useState<{ reference: string; total: number; currency: string } | null>(null);
  // One id per visit, so a double tap or a retry after a lost reply cannot order twice.
  const request = React.useRef("");

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (preview) return;
    const data = new FormData(e.currentTarget);
    const text = (name: string) => String(data.get(name) ?? "").trim();
    setSending(true);
    setError("");
    request.current ||= crypto.randomUUID();
    const { data: result, error: failure } = await browserClient().rpc("place_cod_order", {
      p_slug: slug, p_name: text("name"), p_phone: text("phone"), p_city: text("city"), p_address: text("address"),
      p_quantity: quantity, p_note: text("note"), p_request: request.current, p_token: token,
      p_trap: text("website"), // a field people never see; the database refuses any order that fills it
    });
    setSending(false);
    const refused = failure?.message ?? (result as { error?: string } | null)?.error;
    if (refused) return setError(t.errors[refused as keyof typeof t.errors] ?? t.errors.other);
    setDone(result as { reference: string; total: number; currency: string });
  }

  if (done) {
    return (
      <div role="status" className="text-center">
        <CheckCircle2 className="mx-auto size-10 text-accent-ink" />
        <p className="mt-3 text-lg font-semibold">{t.thanks}</p>
        <p className="mt-1 text-muted">{t.thanksNote}</p>
        <p className="mt-4 text-sm">{t.reference}: <strong>{done.reference}</strong></p>
        <p className="text-sm">{t.total}: <strong>{formatCurrency(Number(done.total), done.currency)}</strong></p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div><h2 className="text-lg font-semibold">{t.formTitle}</h2><p className="mt-1 text-sm text-muted">{t.codNote}</p></div>
      <div><Label htmlFor="name">{t.name}</Label><Input id="name" name="name" autoComplete="name" required minLength={2} maxLength={120} /></div>
      <div><Label htmlFor="phone">{t.phone}</Label><Input id="phone" name="phone" type="tel" autoComplete="tel" required minLength={6} maxLength={30} /></div>
      <div><Label htmlFor="city">{t.city}</Label><Input id="city" name="city" autoComplete="address-level2" required minLength={2} maxLength={80} /></div>
      <div><Label htmlFor="address">{t.address}</Label><Input id="address" name="address" autoComplete="street-address" required minLength={3} maxLength={300} /></div>
      <div><Label htmlFor="quantity">{t.quantity}</Label>
        <Select id="quantity" name="quantity" value={quantity} onChange={(e) => setQuantity(Number(e.target.value))}>
          {Array.from({ length: 10 }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}
        </Select>
      </div>
      <div><Label htmlFor="note">{t.note}</Label><Textarea id="note" name="note" maxLength={500} /></div>
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] size-px" />
      <p className="flex justify-between border-t border-line pt-3 font-semibold"><span>{t.total}</span><span>{formatCurrency(price * quantity, currency)}</span></p>
      {error && <p role="alert" className="text-sm text-accent-ink">{error}</p>}
      <button type="submit" disabled={sending || preview} className="w-full rounded-lg bg-accent px-4 py-3 font-semibold text-white disabled:opacity-60">{sending ? t.sending : t.confirm}</button>
      <p className="text-center text-xs text-muted">{t.privacy}</p>
    </form>
  );
}
