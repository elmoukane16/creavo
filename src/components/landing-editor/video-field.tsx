"use client";

import * as React from "react";
import { Film, Loader2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useT } from "@/lib/i18n/use-t";
import type { Block } from "@/lib/landing/blocks";
import { clock, readVideo, videoProblem, VIDEO_TYPES } from "@/lib/landing/video";
import { currentUserId, uploadPublic, uploadVideo } from "@/lib/shop/media";

/** A short video or a GIF in place of the points. Its first picture is taken here, so the page stays light until someone presses play. */
export function VideoField({ b, pageId, set }: { b: Block; pageId: string; set: (patch: Partial<Block>) => void }) {
  const tr = useT();
  const input = React.useRef<HTMLInputElement>(null);
  const [busy, setBusy] = React.useState(false);
  const [problem, setProblem] = React.useState("");
  async function take(file: File) {
    const wrong = videoProblem(file);
    if (wrong) return setProblem(wrong);
    setBusy(true); setProblem("");
    try {
      const { seconds, picture } = await readVideo(file), base = `${await currentUserId()}/landing/${pageId}/${crypto.randomUUID().slice(0, 12)}`;
      const photo = await uploadPublic(base, picture), video = await uploadVideo(base, file);
      set({ video, photo, seconds });
    } catch (e) { setProblem(e instanceof Error ? e.message : "The video could not be uploaded."); } finally { setBusy(false); }
  }
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="outline" disabled={busy} onClick={() => input.current?.click()}>{busy ? <Loader2 className="animate-spin" /> : <Film />} {b.video ? tr("Change the video") : tr("Add a short video or a GIF")}</Button>
        {b.video && <Button type="button" variant="ghost" onClick={() => set({ video: undefined, seconds: undefined, photo: undefined })}><Trash2 /> {tr("Remove the video")}{b.seconds ? ` (${clock(b.seconds)})` : ""}</Button>}
      </div>
      <input ref={input} type="file" accept={VIDEO_TYPES.join()} aria-label={tr("Add a short video or a GIF")} className="sr-only" tabIndex={-1} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void take(f); }} />
      <p className="mt-1.5 text-xs text-muted">{tr("10 MB and 90 seconds at most. It loads only when the buyer presses play. Use a video you own.")}</p>
      {problem && <p role="alert" className="mt-1 text-sm text-danger">{tr(problem)}</p>}
    </div>
  );
}
