"use client";

import * as React from "react";
import { MessageSquareQuote } from "lucide-react";
import { useT } from "@/lib/i18n/use-t";
import { Button } from "@/components/ui/button";
import { reviewLink } from "@/lib/landing/repository";

/** For a delivered order: one link, for one review. Sending it stays with the merchant. */
export function ReviewLinkButton({ orderId }: { orderId: string }) {
  const tr = useT();
  const [state, setState] = React.useState<{ text: string; link?: string; bad?: boolean } | null>(null);
  async function copy() {
    try { const link = await reviewLink(orderId); await navigator.clipboard.writeText(link).then(() => setState({ text: "Link copied. Send it to your customer." }), () => setState({ text: "Copy this link:", link })); } catch (e) { setState({ text: e instanceof Error ? e.message : "Could not copy the link.", bad: true }); }
  }
  return <div className="col-span-2"><Button type="button" variant="outline" onClick={() => void copy()}><MessageSquareQuote /> {tr("Copy the review link")}</Button>{state && <p role={state.bad ? "alert" : "status"} className="mt-1.5 text-[13px] text-muted">{tr(state.text)} {state.link && <span className="break-all">{state.link}</span>}</p>}</div>;
}
