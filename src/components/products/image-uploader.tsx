"use client";

import * as React from "react";
import { AlertCircle, ImagePlus, Images, Star, X } from "lucide-react";
import { useT } from "@/lib/i18n/use-t";
import { cn } from "@/lib/utils";
import { MediaPicker } from "@/components/media/media-picker";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { MAX_IMAGES, processImage, validateFile } from "@/lib/products/images";
import type { ProductImage } from "@/lib/products/types";
import { supabaseEnabled } from "@/lib/supabase/env";

interface Pending { id: string; name: string; progress: number }

export function ImageUploader({ value, onChange, error }: { value: ProductImage[]; onChange: (v: ProductImage[]) => void; error?: string }) {
  const tr = useT();
  const inputRef = React.useRef<HTMLInputElement>(null);
  const latest = React.useRef(value);
  latest.current = value;
  const [dragging, setDragging] = React.useState(false);
  const [pending, setPending] = React.useState<Pending[]>([]);
  const [problems, setProblems] = React.useState<string[]>([]);
  const [picking, setPicking] = React.useState(false);
  const closePicker = React.useCallback(() => setPicking(false), []);

  async function addFiles(list: FileList | File[]) {
    const files = Array.from(list);
    const issues: string[] = [];
    const room = MAX_IMAGES - latest.current.length - pending.length;
    const accepted: File[] = [];
    for (const f of files) {
      const err = validateFile(f);
      if (err) issues.push(err);
      else if (accepted.length >= room) issues.push(`${f.name}: you can add up to ${MAX_IMAGES} images.`);
      else accepted.push(f);
    }
    setProblems(issues);

    // One after the other: several large photos at once would fill an old phone's memory.
    for (const f of accepted) {
      const pid = `${f.name}-${Math.random().toString(36).slice(2)}`;
      setPending((p) => [...p, { id: pid, name: f.name, progress: 0 }]);
      try {
        const img = await processImage(f, (progress) => setPending((p) => p.map((x) => (x.id === pid ? { ...x, progress } : x))));
        onChange([...latest.current, img]);
        latest.current = [...latest.current, img];
      } catch (e) {
        setProblems((p) => [...p, e instanceof Error ? e.message : `${f.name}: upload failed.`]);
      } finally {
        setPending((p) => p.filter((x) => x.id !== pid));
      }
    }
  }

  function makeMain(id: string) {
    const img = value.find((i) => i.id === id);
    if (img) onChange([img, ...value.filter((i) => i.id !== id)]);
  }

  return (
    <div>
      <div
        role="button" tabIndex={0} aria-label={tr("Upload product images")} aria-describedby="upload-help"
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); inputRef.current?.click(); } }}
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => { e.preventDefault(); setDragging(false); void addFiles(e.dataTransfer.files); }}
        className={cn(
          "flex cursor-pointer flex-col items-center justify-center rounded-card border-2 border-dashed px-6 py-12 text-center transition-colors",
          dragging ? "border-accent bg-cream" : "border-line bg-cream/40 hover:border-field-line",
          error && "border-danger",
        )}
      >
        <span className="grid size-12 place-items-center rounded-full bg-surface shadow-sm"><ImagePlus className="size-5 text-muted" /></span>
        <p className="mt-4 text-sm font-medium">{tr("Drag and drop images here, or")} <span className="underline underline-offset-2">{tr("browse")}</span></p>
        <p id="upload-help" className="mt-1 text-xs text-muted">{tr("JPG, PNG or WEBP · up to 25 MB each · max {MAX_IMAGES} images", { MAX_IMAGES })}</p>
        <input
          ref={inputRef} type="file" multiple accept="image/jpeg,image/png,image/webp" className="sr-only" tabIndex={-1}
          aria-label={tr("Choose product images")}
          onChange={(e) => { if (e.target.files) void addFiles(e.target.files); e.target.value = ""; }}
        />
      </div>

      {error && <p role="alert" className="mt-2 flex items-center gap-1.5 text-xs text-danger"><AlertCircle className="size-3.5" /> {tr(error)}</p>}
      {problems.length > 0 && (
        <ul role="alert" className="mt-3 space-y-1 rounded-field bg-danger-soft p-3 text-xs text-danger">
          {problems.map((p) => <li key={p}>{p}</li>)}
        </ul>
      )}

      {supabaseEnabled && value.length + pending.length < MAX_IMAGES && (
        <Button type="button" variant="outline" className="mt-3" onClick={() => setPicking(true)}><Images /> {tr("Choose from media library")}</Button>
      )}
      {picking && <MediaPicker max={MAX_IMAGES - value.length - pending.length} onPick={(files) => void addFiles(files)} onClose={closePicker} />}

      {(value.length > 0 || pending.length > 0) && (
        <ul className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
          {value.map((img, i) => (
            <li key={img.id} className="group relative overflow-hidden rounded-field border border-line bg-cream">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={img.url} alt={img.name} className="aspect-square w-full object-cover" />
              {i === 0 && <span className="absolute left-2 top-2 rounded-full bg-ink px-2 py-0.5 text-[10px] font-medium text-paper">{tr("Main")}</span>}
              <div className="absolute right-2 top-2 flex gap-1">
                {i !== 0 && (
                  <button type="button" onClick={() => makeMain(img.id)} aria-label={tr("Set {name} as main image", { name: img.name })} className="grid size-7 place-items-center rounded-full bg-surface/95 shadow-sm hover:bg-surface"><Star className="size-3.5" /></button>
                )}
                <button type="button" onClick={() => onChange(value.filter((x) => x.id !== img.id))} aria-label={tr("Remove {name}", { name: img.name })} className="grid size-7 place-items-center rounded-full bg-surface/95 shadow-sm hover:bg-surface"><X className="size-3.5" /></button>
              </div>
              <p className="truncate px-2 py-1.5 text-[11px] text-muted">{img.name}</p>
            </li>
          ))}
          {pending.map((p) => (
            <li key={p.id} className="flex aspect-square flex-col items-center justify-center gap-3 rounded-field border border-line bg-cream/60 p-3" aria-label={tr("Uploading {name}", { name: p.name })}>
              <p className="w-full truncate text-center text-[11px] text-muted">{p.name}</p>
              <Progress value={p.progress} />
              <p className="text-[11px] text-muted">{Math.round(p.progress)}%</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}