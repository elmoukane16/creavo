"use client";

import * as React from "react";
import Link from "next/link";
import { createPortal } from "react-dom";
import { ImageIcon, Loader2 } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useList } from "@/lib/commerce/use-list";
import { listMedia, readMedia } from "@/lib/media/repository";
import { filterMedia, noFilter } from "@/lib/media/rules";
import { MediaGrid } from "./media-grid";

/**
 * Picks images from the library and hands them over as files, so the tool that asked keeps its own copy.
 * Drawn outside the page it was opened from: inside a form, its buttons and the Enter key would submit that form.
 */
export function MediaPicker({ max, onPick, onClose }: { max: number; onPick: (files: File[]) => void; onClose: () => void }) {
  const { items, error, refresh } = useList(listMedia);
  const [picked, setPicked] = React.useState<string[]>([]);
  const [q, setQ] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [problem, setProblem] = React.useState<string | null>(null);
  const images = items && filterMedia(items, { ...noFilter, kind: "image", q }, () => "");

  async function use() {
    setBusy(true);
    setProblem(null);
    try {
      onPick(await Promise.all(picked.map((id) => readMedia(items!.find((m) => m.id === id)!))));
      onClose();
    } catch (e) {
      setProblem(e instanceof Error ? e.message : "Could not read the files.");
      setBusy(false);
    }
  }

  return createPortal(
    <Dialog open title="Choose from your media library" onClose={onClose}>
      {error ? <div className="text-sm"><p role="alert" className="text-accent-ink">{error}</p><Button variant="outline" className="mt-4" onClick={() => void refresh()}>Try again</Button></div>
        : !images ? <Skeleton className="h-64" />
        : !items.some((m) => m.kind === "image") ? <EmptyState icon={ImageIcon} title="No images in your library" description="Add some in the media library first."><Button asChild variant="outline"><Link href="/media">Open the media library</Link></Button></EmptyState>
        : <>
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name or folder" aria-label="Search images" className="mb-4" />
          {images.length ? <MediaGrid items={images} picked={picked} onOpen={(m) => setPicked((p) => (p.includes(m.id) ? p.filter((x) => x !== m.id) : p.length < max ? [...p, m.id] : p))} /> : <p className="py-8 text-center text-sm text-muted">Nothing matches.</p>}
          {problem && <p role="alert" className="mt-4 text-sm text-accent-ink">{problem}</p>}
          <div className="sticky -bottom-5 -mx-5 mt-5 flex items-center justify-between gap-3 border-t border-line bg-white px-5 py-4 sm:-bottom-6 sm:-mx-6 sm:px-6">
            <p className="text-sm text-muted">{picked.length} of {max} chosen</p>
            <Button disabled={!picked.length || busy} onClick={() => void use()}>{busy && <Loader2 className="animate-spin" />} Use {picked.length === 1 ? "image" : "images"}</Button>
          </div>
        </>}
    </Dialog>,
    document.body,
  );
}
