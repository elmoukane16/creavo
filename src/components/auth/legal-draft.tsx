import Link from "next/link";
import { Logo } from "@/components/layout/logo";
import { GlowTitle } from "@/components/shared/glow-title";

/** Plain layout for the legal pages while their final text is unwritten. */
export function LegalDraft({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="halo min-h-dvh px-5 pt-6 pb-[max(2.5rem,var(--badge-space))] sm:px-10 sm:pt-8">
      <Logo className="w-fit" />
      <div className="mx-auto mt-14 max-w-2xl sm:mt-20">
        <h1 className="text-[2.5rem] font-semibold leading-[1.04] tracking-[-0.045em] sm:text-6xl"><GlowTitle>{title}</GlowTitle></h1>
        <div className="glass mt-8 rounded-panel p-6 sm:p-8">
          <p className="rounded-field bg-accent-soft p-3.5 text-sm text-accent-ink">Draft. The final {title} has not been published yet.</p>
          <div className="mt-6 space-y-3 text-base leading-relaxed">{children}</div>
          <p className="mt-8 text-sm"><Link href="/sign-in" className="font-medium underline decoration-accent underline-offset-4 hover:text-accent-ink">Back to sign in</Link></p>
        </div>
      </div>
    </main>
  );
}
