/** Small previews made in the browser, so that opening the library does not download every full file. */
import type { MediaKind } from "./types";

const SIDE = 400;
export interface Preview { blob: Blob | null; width: number | null; height: number | null; seconds: number | null }

async function shrink(source: CanvasImageSource, width: number, height: number) {
  const scale = Math.min(1, SIDE / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  return new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", 0.75)); // PNG where WebP cannot be written
}

const event = (video: HTMLVideoElement, name: string) => new Promise<void>((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error("timeout")), 15_000);
  video.addEventListener(name, () => { clearTimeout(timer); resolve(); }, { once: true });
  video.addEventListener("error", () => { clearTimeout(timer); reject(new Error("unreadable")); }, { once: true });
});

async function videoPreview(file: Blob): Promise<Preview> {
  const url = URL.createObjectURL(file);
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";
  try {
    const loaded = event(video, "loadeddata");
    video.src = url;
    await loaded;
    const seconds = Number.isFinite(video.duration) ? Math.round(video.duration * 10) / 10 : null;
    const seeked = event(video, "seeked");
    video.currentTime = Math.min(0.5, (seconds ?? 0) / 2);
    await seeked;
    return { blob: await shrink(video, video.videoWidth, video.videoHeight), width: video.videoWidth || null, height: video.videoHeight || null, seconds };
  } finally {
    video.removeAttribute("src");
    video.load();
    URL.revokeObjectURL(url);
  }
}

/** An image that cannot be drawn is broken and is refused. A video this browser cannot play is kept, without a preview. */
export async function previewOf(file: Blob, kind: MediaKind): Promise<Preview> {
  if (kind === "video") return videoPreview(file).catch(() => ({ blob: null, width: null, height: null, seconds: null }));
  const image = await createImageBitmap(file);
  try { return { blob: await shrink(image, image.width, image.height), width: image.width, height: image.height, seconds: null }; } finally { image.close(); }
}
