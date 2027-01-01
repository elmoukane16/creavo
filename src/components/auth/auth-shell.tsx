"use client";

import Link from "next/link";
import { LanguageToggle } from "@/components/crm/language-toggle";
import { PageLanguage } from "@/components/layout/page-language";
import { useT } from "@/lib/i18n/use-t";
import { Logo } from "@/components/layout/logo";
import { playfair } from "@/lib/fonts";
import { cn } from "@/lib/utils";

export function AuthShell({ title, intro, children }: { title: string; intro: string; children: React.ReactNode }) {
  const tr = useT();
  return (
    <main className={cn(playfair.variable, "relative isolate flex min-h-dvh flex-col overflow-hidden px-5 pt-6 pb-[max(1.5rem,var(--badge-space))] sm:px-10 sm:pt-8")}>
      <PageLanguage />
      <div className="flex items-center justify-between gap-4"><Logo /><LanguageToggle /></div>
      <div className="mx-auto grid w-full max-w-md flex-1 content-center gap-7 py-10 lg:max-w-6xl lg:grid-cols-[minmax(0,1fr)_26rem] lg:items-center lg:gap-20">
        <div>
          <p className="inline-flex rounded-full border border-line bg-surface px-3.5 py-1.5 text-sm font-medium text-ink">{tr("Create. Market. Sell.")}</p>
          <h1 className="mt-5 text-balance font-display text-[2.75rem] font-normal leading-[1.08] tracking-[-0.015em] sm:text-6xl lg:text-7xl">{tr(title)}</h1>
          <p className="mt-4 max-w-md text-base text-muted lg:mt-6 lg:text-lg">{tr(intro)}</p>
        </div>
        <div className="relative">
          {/* Tied to the card, so its gold edge never runs through the title, whatever the width or language. */}
          <div aria-hidden className="sphere absolute -top-4 left-1/2 -z-10 size-[44rem] -translate-x-1/2 lg:top-1/2 lg:-left-16 lg:size-[46rem] lg:translate-x-0 lg:-translate-y-1/2" />
          <div className="glass rounded-panel p-6 sm:p-8">{children}</div>
        </div>
      </div>
      <p className="text-center text-sm text-muted lg:text-left">
        <Link href="/privacy" className="inline-flex min-h-6 items-center underline-offset-4 hover:text-ink hover:underline">{tr("Privacy Policy")}</Link>
        <span aria-hidden> · </span>
        <Link href="/terms" className="inline-flex min-h-6 items-center underline-offset-4 hover:text-ink hover:underline">{tr("Terms of Service")}</Link>
      </p>
    </main>
  );
}
