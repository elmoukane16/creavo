import Link from "next/link";
import { Logo } from "@/components/layout/logo";
import { GlowTitle } from "@/components/shared/glow-title";

export function AuthShell({ title, intro, children }: { title: string; intro: string; children: React.ReactNode }) {
  return (
    <main className="halo flex min-h-dvh flex-col px-5 pt-6 pb-[max(1.5rem,var(--badge-space))] sm:px-10 sm:pt-8">
      <Logo className="self-start" />
      <div className="mx-auto grid w-full max-w-md flex-1 content-center gap-7 py-10 lg:max-w-6xl lg:grid-cols-[minmax(0,1fr)_26rem] lg:items-center lg:gap-20">
        <div>
          <p className="inline-flex rounded-full border border-accent bg-accent-soft px-3.5 py-1.5 text-sm font-medium text-accent-ink">Create. Market. Sell.</p>
          <h1 className="mt-5 text-balance text-[2.5rem] font-semibold leading-[1.04] tracking-[-0.045em] sm:text-5xl lg:text-7xl"><GlowTitle>{title}</GlowTitle></h1>
          <p className="mt-4 max-w-md text-base text-muted lg:mt-6 lg:text-lg">{intro}</p>
        </div>
        <div className="glass rounded-panel p-6 sm:p-8">{children}</div>
      </div>
      <p className="text-center text-sm text-muted lg:text-left">
        <Link href="/privacy" className="inline-flex min-h-6 items-center underline-offset-4 hover:text-ink hover:underline">Privacy Policy</Link>
        <span aria-hidden> · </span>
        <Link href="/terms" className="inline-flex min-h-6 items-center underline-offset-4 hover:text-ink hover:underline">Terms of Service</Link>
      </p>
    </main>
  );
}
