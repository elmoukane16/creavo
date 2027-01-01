"use client";

import Link from "next/link";
import { LanguageToggle } from "@/components/crm/language-toggle";
import { Night } from "@/components/layout/night";
import { PageLanguage } from "@/components/layout/page-language";
import { useT } from "@/lib/i18n/use-t";
import { Logo } from "@/components/layout/logo";
import { playfair } from "@/lib/fonts";
import { cn } from "@/lib/utils";

/** The title, with the brand name in gold. */
function BrandTitle({ children }: { children: string }) {
  const [before, after] = children.split("STORAVID");
  return after === undefined ? children : <>{before}<span className="text-gold pb-[0.12em]">STORAVID</span>{after}</>;
}

export function AuthShell({ title, intro, children }: { title: string; intro: string; children: React.ReactNode }) {
  const tr = useT();
  return (
    <main className={cn(playfair.variable, "melted flex min-h-dvh flex-col px-5 pt-6 pb-[max(1.5rem,var(--badge-space))] sm:px-10 sm:pt-8")}>
      <Night />
      <PageLanguage />
      <div className="flex items-center justify-between gap-4"><Logo /><LanguageToggle /></div>
      <div className="mx-auto grid w-full max-w-md flex-1 content-center gap-7 py-10 lg:max-w-6xl lg:grid-cols-[minmax(0,1fr)_26rem] lg:items-center lg:gap-20">
        <div>
          <p className="inline-flex rounded-full border border-line px-3.5 py-1.5 text-sm font-medium text-ink">{tr("Create. Market. Sell.")}</p>
          <h1 className="mt-5 text-balance font-display text-[2.75rem] font-normal leading-[1.08] tracking-[-0.015em] sm:text-6xl lg:text-7xl"><BrandTitle>{tr(title)}</BrandTitle></h1>
          <p className="mt-4 max-w-md text-base text-muted lg:mt-6 lg:text-lg">{tr(intro)}</p>
        </div>
        <div className="glass rounded-panel p-6 sm:p-8">{children}</div>
      </div>
      <p className="text-center text-sm text-ink lg:text-left">
        <Link href="/privacy" className="inline-flex min-h-6 items-center underline-offset-4 hover:underline">{tr("Privacy Policy")}</Link>
        <span aria-hidden> · </span>
        <Link href="/terms" className="inline-flex min-h-6 items-center underline-offset-4 hover:underline">{tr("Terms of Service")}</Link>
      </p>
    </main>
  );
}
