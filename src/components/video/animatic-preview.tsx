"use client";

import * as React from "react";
import { Pause, Play, RotateCcw } from "lucide-react";
import { useT } from "@/lib/i18n/use-t";
import { Button } from "@/components/ui/button";
import { Thumb } from "@/components/shared/thumb";
import type { ProductImage } from "@/lib/products/types";
import type { AspectRatio } from "@/lib/ugc/types";
import type { MotionId, Scene } from "@/lib/video/types";
import { cn } from "@/lib/utils";

const frame: Record<AspectRatio, string> = { "9:16": "aspect-[9/16] max-w-[220px]", "1:1": "aspect-square max-w-[300px]", "16:9": "aspect-video max-w-full" };
const motionFrom: Record<MotionId, string> = { "zoom-in": "scale(1)", "zoom-out": "scale(1.18)", pan: "scale(1.15) translateX(-5%)", still: "scale(1)" };
const motionTo: Record<MotionId, string> = { "zoom-in": "scale(1.18)", "zoom-out": "scale(1)", pan: "scale(1.15) translateX(5%)", still: "scale(1)" };

/** Plays the storyboard in the browser from the product photos. It is a layout preview, not a rendered video. */
export function AnimaticPreview({ scenes, images, ratio, motion, captions }: {
  scenes: Scene[]; images: ProductImage[]; ratio: AspectRatio; motion: MotionId; captions: boolean;
}) {
  const tr = useT();
  const [index, setIndex] = React.useState(0);
  const [playing, setPlaying] = React.useState(false);
  const [moved, setMoved] = React.useState(false);
  const safe = Math.min(index, Math.max(0, scenes.length - 1));
  const scene = scenes[safe];
  const image = images.find((i) => i.id === scene?.imageId);

  React.useEffect(() => {
    if (!playing || !scene) return;
    setMoved(false);
    const start = setTimeout(() => setMoved(true), 30);
    const next = setTimeout(() => {
      if (safe >= scenes.length - 1) setPlaying(false);
      else setIndex(safe + 1);
    }, Math.max(0.5, scene.seconds) * 1000);
    return () => { clearTimeout(start); clearTimeout(next); };
  }, [playing, safe, scene, scenes.length]);

  function toggle() {
    if (!playing && safe >= scenes.length - 1) setIndex(0);
    setPlaying((p) => !p);
  }

  return (
    <div>
      <div className="flex justify-center rounded-card bg-cream/50 p-4">
        <div className={cn("relative w-full overflow-hidden rounded-field bg-cream", frame[ratio])} aria-label={tr("Storyboard preview")}>
          {image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={scene?.id} src={image.url} alt="" className="absolute inset-0 size-full object-cover"
              style={{ transform: playing && moved ? motionTo[motion] : motionFrom[motion], transition: playing && moved ? `transform ${scene?.seconds ?? 2}s linear` : "none" }} />
          ) : <Thumb className="absolute inset-0 size-full rounded-none" label={tr("No image for this scene")} />}
          {captions && scene?.caption && <p className="absolute inset-x-3 bottom-9 rounded-md bg-ink/80 px-2 py-1 text-center text-xs font-medium text-paper">{scene.caption}</p>}
          <span className="absolute bottom-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-surface/95 px-2.5 py-1 text-[10px] text-muted shadow-sm">{tr("Preview — not a rendered video")}</span>
        </div>
      </div>
      <div className="mt-3 flex items-center gap-2">
        <Button type="button" variant="outline" size="sm" onClick={toggle} disabled={!scenes.length}>{playing ? <Pause /> : <Play />}{playing ? tr("Pause") : tr("Play")}</Button>
        <Button type="button" variant="ghost" size="sm" onClick={() => { setPlaying(false); setIndex(0); }} aria-label={tr("Restart preview")}><RotateCcw /></Button>
        <div className="ml-auto flex">
          {scenes.map((s, i) => (
            <button key={s.id} type="button" onClick={() => { setPlaying(false); setIndex(i); }} aria-label={tr("Show scene {x}", { x: i + 1 })} aria-current={i === safe}
              className="grid h-6 min-w-6 place-items-center"><span aria-hidden className={cn("h-2 rounded-full transition-all duration-200", i === safe ? "w-5 bg-accent" : "w-2 bg-field-line")} /></button>
          ))}
        </div>
      </div>
    </div>
  );
}