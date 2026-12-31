import Link from "next/link";
import { Logo } from "@/components/layout/logo";

/** Plain layout for the legal pages while their final text is unwritten. */
export function LegalDraft({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto min-h-dvh max-w-2xl px-4 pt-10 pb-[max(2.5rem,var(--badge-space))]">
      <Logo />
      <h1 className="mt-10 text-2xl font-semibold tracking-tight">{title}</h1>
      <p className="mt-4 rounded-lg bg-accent-soft p-3 text-sm text-accent-ink">Draft. The final {title} has not been published yet.</p>
      <div className="mt-6 space-y-3 text-sm leading-relaxed">{children}</div>
      <p className="mt-8 text-sm"><Link href="/sign-in" className="font-medium underline underline-offset-4">Back to sign in</Link></p>
    </main>
  );
}
