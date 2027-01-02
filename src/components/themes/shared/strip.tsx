"use client";

import * as React from "react";
import { Pause, Play, X } from "lucide-react";
import { themeLabels } from "@/lib/shop/labels-theme";
import { mediaUrl } from "@/lib/shop/links";
import type { Fade } from "@/lib/shop/types";
import type { PageLanguage } from "@/lib/storefront/types";
import { cn } from "@/lib/utils";

/** A row swiped sideways by the browser itself, and which of its items is on screen. */
export function useStrip(count: number) {
  const ref = React.useRef<HTMLUListElement>(null);
  const [at, setAt] = React.useState(0);
  const onScroll = () => { const el = ref.current; if (el?.clientWidth) setAt(Math.max(0, Math.min(count - 1, Math.round(el.scrollLeft / el.clientWidth)))); };
  // Only the row moves, never the page.
  const go = React.useCallback((i: number, smooth = true) => { const el = ref.current; el?.scrollTo({ left: i * el.clientWidth, behavior: smooth ? "smooth" : "instant" }); }, []);
  return { ref, at, onScroll, go };
}

export function Dots({ count, at, onGo, label }: { count: number; at: number; onGo: (i: number) => void; label: (i: number, n: number) => string }) {
  if (count < 2) return null;
  return <div className="t-dots">{Array.from({ length: count }, (_, i) => <button key={i} type="button" aria-label={label(i + 1, count)} aria-current={at === i || undefined} onClick={() => onGo(i)} className="-m-1.5 grid min-h-6 place-items-center p-1.5"><i data-on={at === i || undefined} /></button>)}</div>;
}

/** Changes every 5 seconds until someone touches it, and not at all for people who asked for less movement. */
export function useAutoplay(strip: React.RefObject<HTMLElement | null>, count: number, at: number, go: (i: number) => void) {
  const [playing, setPlaying] = React.useState(false);
  const [held, setHeld] = React.useState(false);
  React.useEffect(() => { // Nor in the merchant's preview, which nobody can pause.
    if (count > 1 && !strip.current?.closest("[inert]") && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) setPlaying(true); }, [count, strip]);
  React.useEffect(() => {
    if (!playing || held) return;
    const timer = setTimeout(() => { if (!document.hidden) go((at + 1) % count); }, 5000);
    return () => clearTimeout(timer);
  }, [playing, held, at, count, go]);
  return { playing, setPlaying, hold: { onPointerDown: () => setPlaying(false), onFocus: () => setHeld(true), onBlur: () => setHeld(false), onMouseEnter: () => setHeld(true), onMouseLeave: () => setHeld(false) } };
}
export function PlayButton({ playing, onChange, language }: { playing: boolean; onChange: (on: boolean) => void; language: PageLanguage }) {
  const t = themeLabels[language];
  return <button type="button" aria-label={playing ? t.pause : t.play} onClick={() => onChange(!playing)} className="grid size-11 place-items-center rounded-full bg-white/80">{playing ? <Pause className="size-4" /> : <Play className="size-4" />}</button>;
}

export const meltClass = (fade: Fade | undefined, wide = false) => (fade === "all" ? "t-melt-all" : fade === "band" && !wide ? "t-melt-band" : "");

/** The product's photos: edge to edge on a phone, melting into the page when their own edge allows it, in a soft frame otherwise. */
export function Gallery({ photos, name, language, show, thumbs, className }: { photos: { s?: string; l: string; fade?: Fade }[]; name: string; language: PageLanguage; /** Photo of the chosen variant. */ show?: number | null; /** Small photos below, in place of the dots. */ thumbs?: boolean; className?: string }) {
  const t = themeLabels[language];
  const { ref, at, onScroll, go } = useStrip(photos.length);
  const box = React.useRef<HTMLDialogElement>(null);
  const [large, setLarge] = React.useState(false);
  const first = React.useRef(true);
  React.useEffect(() => { if (show != null) go(show, !first.current); first.current = false; }, [show, go]);
  return (
    <section aria-roledescription="carousel" aria-label={t.photos} className={cn("relative", className)}>
      <ul ref={ref} onScroll={onScroll} className="t-strip">
        {photos.map((p, i) => (
          <li key={p.l} className={cn(!p.fade && "px-4 pt-20 @3xl:p-0")}>
            <button type="button" aria-label={`${t.zoom} ${i + 1}`} onClick={() => { setLarge(false); box.current?.showModal(); }} className="block w-full cursor-zoom-in">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={mediaUrl(p.l)} alt={i === 0 ? name : `${name}, ${t.photo(i + 1, photos.length)}`} width={1080} height={1080} fetchPriority={i === 0 ? "high" : undefined} loading={i === 0 ? "eager" : "lazy"}
                className={cn("aspect-square w-full", p.fade ? "object-cover" : "rounded-3xl object-contain", meltClass(p.fade), p.fade === "band" && "@3xl:rounded-3xl")} />
            </button>
          </li>
        ))}
      </ul>
      {thumbs && photos.length > 1 ? <ul className="flex gap-2.5 px-4 pt-3 @3xl:px-0">{photos.slice(0, photos.length > 5 ? 4 : 5).map((p, i) => <li key={p.l}><button type="button" aria-label={t.photo(i + 1, photos.length)} aria-current={at === i || undefined} onClick={() => go(i)} className={cn("block size-14 overflow-hidden rounded-xl border-2 @3xl:size-18", at === i ? "border-[var(--t-chosen-line)]" : "border-transparent")}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={mediaUrl(p.s ?? p.l)} alt="" width={72} height={72} loading="lazy" className="size-full object-cover" /></button></li>)}{photos.length > 5 && <li><button type="button" aria-label={t.photo(5, photos.length)} onClick={() => go(4)} className="t-card grid size-14 place-items-center !rounded-xl font-semibold @3xl:size-18">+{photos.length - 4}</button></li>}</ul>
      : <div className="absolute inset-x-0 bottom-5 flex justify-center"><Dots count={photos.length} at={at} onGo={go} label={t.photo} /></div>}
      <dialog ref={box} aria-label={name} className="m-0 h-dvh max-h-none w-screen max-w-none bg-white p-0">
        <div className="h-full overflow-auto">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <button type="button" aria-label={t.zoom} onClick={() => setLarge(!large)} className={cn("grid min-h-full place-items-center", large ? "w-[220%] cursor-zoom-out @3xl:w-full" : "w-full cursor-zoom-in")}><img src={mediaUrl(photos[at]?.l ?? "")} alt={name} className={cn("w-full object-contain", !large && "max-h-dvh")} /></button>
        </div>
        <button type="button" aria-label={t.close} onClick={() => box.current?.close()} className="fixed right-4 top-4 grid size-12 place-items-center rounded-full bg-black/80 text-white"><X className="size-5" /></button>
      </dialog>
    </section>
  );
}
