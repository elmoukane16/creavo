"use client";

import { ArrowDown, ArrowUp, Plus, RefreshCw, Trash2 } from "lucide-react";
import { useT } from "@/lib/i18n/use-t";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Thumb } from "@/components/shared/thumb";
import type { ProductImage } from "@/lib/products/types";
import { retime, sceneId } from "@/lib/video/storyboard";
import type { Scene } from "@/lib/video/types";

const MAX_SCENES = 6;

export function StoryboardEditor({ scenes, images, total, onChange, onRebuild }: {
  scenes: Scene[]; images: ProductImage[]; total: number; onChange: (s: Scene[]) => void; onRebuild: () => void;
}) {
  const tr = useT();
  const patch = (i: number, p: Partial<Scene>) => onChange(scenes.map((s, n) => (n === i ? { ...s, ...p } : s)));
  function move(i: number, by: number) {
    const next = [...scenes];
    [next[i], next[i + by]] = [next[i + by], next[i]];
    onChange(next);
  }

  return (
    <div>
      <ol className="space-y-3">
        {scenes.map((s, i) => {
          const image = images.find((x) => x.id === s.imageId);
          return (
            <li key={s.id} className="flex flex-col gap-3 rounded-card border border-line p-3 sm:flex-row">
              {image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={image.url} alt="" className="size-16 shrink-0 rounded-field object-cover" />
              ) : <Thumb seed={i} className="size-16 shrink-0" />}
              <div className="min-w-0 flex-1 space-y-2">
                <Input value={s.caption} maxLength={120} onChange={(e) => patch(i, { caption: e.target.value })} placeholder={tr("Caption for this scene")} aria-label={tr("Scene {x} caption", { x: i + 1 })} />
                <div className="flex flex-wrap items-center gap-2">
                  {images.length > 1 && (
                    <Select value={s.imageId ?? ""} onChange={(e) => patch(i, { imageId: e.target.value })} aria-label={tr("Scene {x} image", { x: i + 1 })} className="h-8 w-40">
                      {images.map((x, n) => <option key={x.id} value={x.id}>{tr("Image {x}", { x: n + 1 })}</option>)}
                    </Select>
                  )}
                  <span className="text-xs text-muted">{tr("Scene {x} · {seconds}s", { x: i + 1, seconds: s.seconds })}</span>
                  <span className="ml-auto flex">
                    <Button type="button" variant="ghost" size="sm" onClick={() => move(i, -1)} disabled={i === 0} aria-label={tr("Move scene {x} up", { x: i + 1 })}><ArrowUp /></Button>
                    <Button type="button" variant="ghost" size="sm" onClick={() => move(i, 1)} disabled={i === scenes.length - 1} aria-label={tr("Move scene {x} down", { x: i + 1 })}><ArrowDown /></Button>
                    <Button type="button" variant="ghost" size="sm" onClick={() => onChange(retime(scenes.filter((_, n) => n !== i), total))} disabled={scenes.length <= 1} aria-label={tr("Delete scene {x}", { x: i + 1 })}><Trash2 /></Button>
                  </span>
                </div>
              </div>
            </li>
          );
        })}
      </ol>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button type="button" variant="outline" size="sm" disabled={scenes.length >= MAX_SCENES}
          onClick={() => onChange(retime([...scenes, { id: sceneId(), imageId: images[0]?.id ?? null, caption: "", seconds: 0 }], total))}><Plus /> {tr("Add scene")}</Button>
        <Button type="button" variant="ghost" size="sm" onClick={onRebuild}><RefreshCw /> {tr("Rebuild from product")}</Button>
      </div>
      <p className="mt-3 text-xs text-muted">{tr("Captions start from facts saved on your product. No claims or offers are added for you.")}</p>
    </div>
  );
}