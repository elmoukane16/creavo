"use client";

import Link from "next/link";
import { LanguageToggle } from "@/components/crm/language-toggle";
import { Night } from "@/components/layout/night";
import { PageLanguage } from "@/components/layout/page-language";
import { useT } from "@/lib/i18n/use-t";
import { Logo } from "@/components/layout/logo";

/** Plain layout for the legal pages while their final text is unwritten. */
export function LegalDraft({ title, children }: { title: string; children: React.ReactNode }) {
  const tr = useT();
  return (
    <main className="min-h-dvh px-5 pt-6 pb-[max(2.5rem,var(--badge-space))] sm:px-10 sm:pt-8">
      <Night />
      <PageLanguage />
      <div className="flex items-center justify-between gap-4"><Logo className="w-fit" /><LanguageToggle /></div>
      <div className="mx-auto mt-14 max-w-2xl sm:mt-20">
        <h1 className="text-3xl font-semibold leading-tight tracking-[-0.03em] sm:text-4xl">{tr(title)}</h1>
        <div className="mt-8 rounded-card border border-line bg-surface p-6 sm:p-8">
          <p className="rounded-field bg-cream p-3.5 text-sm">{tr("Draft. The final {title} has not been published yet.", { title: tr(title) })}</p>
          <div className="mt-6 space-y-3 text-base leading-relaxed">{children}</div>
          <p className="mt-8 text-sm"><Link href="/sign-in" className="font-medium underline decoration-field-line underline-offset-4 hover:text-ink">{tr("Back to sign in")}</Link></p>
        </div>
      </div>
    </main>
  );
}
