"use client";

import { Film, ImageIcon, Play } from "lucide-react";
import { useT } from "@/lib/i18n/use-t";
import type { MediaItem } from "@/lib/media/types";
import { cn } from "@/lib/utils";

/** Used by the library and by the window where a tool picks files. `picked` turns it into a multiple choice. */
export function MediaGrid({ items, onOpen, picked }: { items: MediaItem[]; onOpen: (m: MediaItem) => void; picked?: string[] }) {
  const tr = useT();
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
      {items.map((m) => {
        const on = picked?.includes(m.id);
        return (
          <li key={m.id}>
            <button type="button" onClick={() => onOpen(m)} aria-pressed={picked ? on : undefined} aria-label={picked ? m.name : tr("Open {name}", { name: m.name })}
              className={cn("block w-full overflow-hidden rounded-field border bg-surface text-left transition-colors", on ? "border-accent ring-2 ring-accent" : "border-line hover:border-field-line")}>
              <span className="relative grid aspect-square place-items-center bg-cream">
                {m.thumbUrl ? <img src={m.thumbUrl} alt="" loading="lazy" className="size-full object-contain" /> : m.kind === "video" ? <Film className="size-8 text-muted" /> : <ImageIcon className="size-8 text-muted" />}
                {m.kind === "video" && <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-full bg-ink/80 px-2 py-0.5 text-xs text-paper"><Play className="size-3" />{m.seconds === null ? tr("Video") : `${Math.round(m.seconds)} s`}</span>}
              </span>
              <span className="block truncate px-3 py-2 text-xs">{m.name}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
