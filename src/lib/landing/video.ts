/** A short video or a GIF, read on the merchant's device: how long it lasts, and its first picture. Nothing is converted or sent elsewhere. */
export const MOST_VIDEO = 10 * 1024 * 1024, LONGEST = 90;
export const VIDEO_TYPES = ["video/mp4", "video/webm", "image/gif"];
/** What stops this file, or "". */
export const videoProblem = (f: { type: string; size: number }) => (!VIDEO_TYPES.includes(f.type) ? "Choose an MP4 or WebM video, or a GIF." : f.size > MOST_VIDEO ? "This video is over 10 MB. Make it shorter, or lower its quality." : "");
/** "0:32" */
export const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;

export async function readVideo(file: File): Promise<{ seconds: number; picture: Blob }> {
  const url = URL.createObjectURL(file), canvas = document.createElement("canvas");
  const draw = async (what: CanvasImageSource, w: number, h: number) => {
    const scale = Math.min(1, 900 / Math.max(w, h));
    canvas.width = Math.max(1, Math.round(w * scale)); canvas.height = Math.max(1, Math.round(h * scale));
    canvas.getContext("2d")!.drawImage(what, 0, 0, canvas.width, canvas.height);
    const out = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/webp", 0.8));
    if (!out) throw new Error("This video cannot be read here. Try an MP4.");
    return out;
  };
  try {
    if (file.type === "image/gif") { const img = await createImageBitmap(file); return { seconds: 0, picture: await draw(img, img.width, img.height) }; }
    const v = document.createElement("video");
    v.muted = true; v.playsInline = true; v.preload = "auto"; v.src = url;
    const wait = (event: string) => new Promise<void>((ok, no) => { const t = setTimeout(() => no(new Error("This video cannot be read here. Try an MP4.")), 15000); v.addEventListener(event, () => { clearTimeout(t); ok(); }, { once: true }); v.addEventListener("error", () => { clearTimeout(t); no(new Error("This video cannot be read here. Try an MP4.")); }, { once: true }); });
    await wait("loadeddata");
    if (v.duration > LONGEST) throw new Error("Keep it under 90 seconds: buyers watch the beginning.");
    // A little after the start: the very first picture is often black.
    const seeked = wait("seeked"); v.currentTime = Math.min(0.6, v.duration / 3); await seeked;
    return { seconds: Math.max(1, Math.round(v.duration)), picture: await draw(v, v.videoWidth, v.videoHeight) };
  } finally { URL.revokeObjectURL(url); }
}
