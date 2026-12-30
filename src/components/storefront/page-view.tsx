import { Check, ShieldCheck, Truck } from "lucide-react";
import { labels } from "@/lib/storefront/labels";
import type { PageContent } from "@/lib/storefront/types";
import { formatCurrency } from "@/lib/utils";

/** The page a buyer sees. The editor renders the same component as its preview. */
export function PageView({ page, images, storeName, children }: { page: PageContent; images: string[]; storeName?: string; children: React.ReactNode }) {
  const t = labels[page.language];
  const shows = (id: string) => page.sections.includes(id);
  const heading = "mb-3 text-lg font-semibold";

  return (
    <article lang={page.language} className="mx-auto max-w-xl bg-white">
      {storeName && <p className="px-5 pt-5 text-center text-xs font-semibold uppercase tracking-widest text-muted">{storeName}</p>}

      <header className="px-5 py-5 text-center">
        {/* eslint-disable-next-line @next/next/no-img-element -- signed storage links */}
        {images[0] && <img src={images[0]} alt={page.title} className="mb-5 aspect-square w-full rounded-xl object-cover" />}
        <h1 className="text-2xl font-semibold tracking-tight">{page.title}</h1>
        {page.headline && <p className="mt-2 text-muted">{page.headline}</p>}
        <p className="mt-4 flex items-baseline justify-center gap-3">
          <span className="text-3xl font-semibold">{formatCurrency(page.price, page.currency)}</span>
          {page.compareAtPrice !== null && <s className="text-muted">{formatCurrency(page.compareAtPrice, page.currency)}</s>}
        </p>
        <p className="mt-3 inline-flex items-center gap-2 rounded-full bg-accent-soft px-3 py-1 text-sm font-medium text-accent-ink"><Truck className="size-4" /> {t.cod}</p>
        {page.deliveryNote && <p className="mt-2 text-sm text-muted">{page.deliveryNote}</p>}
        <a href="#order" className="mt-5 block rounded-lg bg-accent px-4 py-3 font-semibold text-white">{t.orderNow}</a>
      </header>

      {shows("gallery") && images.length > 1 && (
        <div className="grid grid-cols-2 gap-2 px-5 pb-6">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {images.slice(1).map((src) => <img key={src} src={src} alt="" loading="lazy" className="aspect-square w-full rounded-lg object-cover" />)}
        </div>
      )}

      {shows("benefits") && page.benefits.length > 0 && (
        <section className="bg-cream px-5 py-6">
          <h2 className={heading}>{t.benefits}</h2>
          <ul className="space-y-2">{page.benefits.map((b, i) => <li key={i} className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-accent-ink" />{b}</li>)}</ul>
        </section>
      )}

      {shows("description") && page.description && (
        <section className="px-5 py-6"><h2 className={heading}>{t.description}</h2><p className="whitespace-pre-line text-muted">{page.description}</p></section>
      )}

      {shows("faq") && page.faq.length > 0 && (
        <section className="px-5 py-6">
          <h2 className={heading}>{t.faq}</h2>
          <div className="space-y-2">{page.faq.map((f, i) => <details key={i} className="rounded-lg border border-line px-4 py-3"><summary className="cursor-pointer font-medium">{f.q}</summary><p className="mt-2 text-muted">{f.a}</p></details>)}</div>
        </section>
      )}

      {shows("guarantee") && page.guarantee && (
        <section className="flex gap-3 bg-cream px-5 py-6">
          <ShieldCheck className="size-6 shrink-0" />
          <div><h2 className="font-semibold">{t.guarantee}</h2><p className="mt-1 text-muted">{page.guarantee}</p></div>
        </section>
      )}

      <section id="order" className="scroll-mt-4 border-t border-line px-5 py-6">{children}</section>
    </article>
  );
}
