"use client";

import * as React from "react";
import Link from "next/link";
import { themeLabels } from "@/lib/shop/labels-theme";
import { mediaUrl } from "@/lib/shop/links";
import type { Slide } from "@/lib/shop/types";
import type { PageLanguage } from "@/lib/storefront/types";
import { cn } from "@/lib/utils";
import { Dots, PlayButton, useAutoplay, useStrip } from "./strip";

/** The home page's pictures. Words never lie on a photo, so they stay readable whatever the merchant uploads. Every slide has the same height. */
export function Slideshow({ shop, slides, language, fallback, heading }: { shop: string; slides: Slide[]; language: PageLanguage; /** The theme's own pictures, for a slide without one. */ fallback: { phone: string; desktop: string }; /** The shop's name, read as the page's title. */ heading: string }) {
  const t = themeLabels[language];
  const { ref, at, onScroll, go } = useStrip(slides.length);
  const { playing, setPlaying, hold } = useAutoplay(ref, slides.length, at, go);
  // The first picture has the line to itself; the others follow once the page is there.
  const [rest, setRest] = React.useState(false);
  React.useEffect(() => { const on = () => setRest(true); if (document.readyState === "complete") on(); else { window.addEventListener("load", on); return () => window.removeEventListener("load", on); } }, []);
  return (
    <section aria-roledescription="carousel" aria-label={t.slides} {...hold}>
      <h1 className="sr-only">{heading}</h1>
      <ul ref={ref} onScroll={onScroll} className="t-strip">
        {slides.map((s, i) => {
          const phone = s.phone || s.desktop, desktop = s.desktop || s.phone;
          return (
            <li key={s.id} aria-label={t.slide(i + 1, slides.length)} inert={i !== at} className="@3xl:grid @3xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] @3xl:items-center">
              <div className="flex h-52 flex-col items-center justify-center px-6 text-center @3xl:h-auto @3xl:items-start @3xl:py-10 @3xl:pl-[max(2rem,calc((100cqw-72rem)/2+2rem))] @3xl:text-left">
                <p className="t-title line-clamp-2 text-balance text-[2rem] font-semibold leading-[1.12] tracking-tight @3xl:line-clamp-3 @3xl:text-6xl">{s.title}</p>
                {s.text && <p className="mt-2 line-clamp-2 text-pretty @3xl:mt-4 @3xl:text-lg">{s.text}</p>}
                {s.button && <Link href={`/s/${shop}/${s.link || "products"}`} prefetch={false} className="t-btn-dark t-hero-btn mt-4 @3xl:mt-7">{s.button}</Link>}
              </div>
              <div className="aspect-[39/30] w-full @3xl:aspect-[16/11]">
                {(i === 0 || rest) && (
                  <picture>
                    <source media="(min-width: 48rem)" srcSet={desktop ? mediaUrl(desktop) : fallback.desktop} />
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={phone ? mediaUrl(phone) : fallback.phone} alt="" fetchPriority={i === 0 ? "high" : "low"} className={cn("t-hero size-full object-cover object-bottom")} />
                  </picture>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      {slides.length > 1 && <div className="relative z-10 -mt-10 flex items-center justify-center gap-2 pb-2"><Dots count={slides.length} at={at} onGo={(i) => { setPlaying(false); go(i); }} label={t.slide} /><PlayButton playing={playing} onChange={setPlaying} language={language} /></div>}
    </section>
  );
}
