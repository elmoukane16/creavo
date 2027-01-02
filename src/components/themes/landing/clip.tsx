"use client";

import * as React from "react";
import { Play } from "lucide-react";
import { videoUrl } from "@/lib/shop/links";
import { clock } from "@/lib/landing/video";

/** A light picture first. The video is downloaded only when someone asks for it. */
export function Clip({ video, picture, seconds, label, name }: { video: string; picture: string; seconds?: number; label: string; name: string }) {
  const [on, setOn] = React.useState(false);
  const frame = "aspect-[4/3] w-full rounded-3xl";
  if (on) return video.endsWith(".gif")
    /* eslint-disable-next-line @next/next/no-img-element */
    ? <img src={videoUrl(video)} alt={name} className={`${frame} object-cover`} />
    : <video src={videoUrl(video)} poster={picture || undefined} controls autoPlay playsInline aria-label={name} className={`${frame} bg-black object-contain`} />;
  return (
    <button type="button" data-clip onClick={() => setOn(true)} className={`${frame} group relative block overflow-hidden bg-(image:--t-chosen) text-left`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {picture && <img src={picture} alt="" loading="lazy" className="size-full object-cover" />}
      <span aria-hidden className="absolute left-1/2 top-1/2 grid size-18 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-(image:--t-dark) text-white transition-transform group-hover:scale-105"><Play className="ml-1 size-8 fill-current" /></span>
      <span className="absolute bottom-3 left-3 rounded-2xl bg-white/95 px-4 py-2 leading-tight text-[var(--ink)]"><strong className="block font-semibold">{label}</strong>{!!seconds && clock(seconds)}</span>
    </button>
  );
}
