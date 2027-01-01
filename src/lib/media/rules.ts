import { currentLocale } from "../language-store.ts";
import type { MediaFile, MediaKind } from "./types.ts";

const MB = 1024 * 1024;
export const MAX_IMAGE = 8 * MB;
export const MAX_VIDEO = 25 * MB;
/** Also enforced by the database (migration 0015). */
export const MAX_TOTAL = 300 * MB;

const TYPES: Record<string, { kind: MediaKind; extension: string }> = {
  "image/jpeg": { kind: "image", extension: "jpg" },
  "image/png": { kind: "image", extension: "png" },
  "image/webp": { kind: "image", extension: "webp" },
  "video/mp4": { kind: "video", extension: "mp4" },
  "video/webm": { kind: "video", extension: "webm" },
  "video/quicktime": { kind: "video", extension: "mov" },
};
export const ACCEPT = Object.keys(TYPES).join(",");
export const typeOf = (mime: string) => (Object.hasOwn(TYPES, mime) ? TYPES[mime] : undefined);

/** What the first bytes say the file really is. A renamed file is refused, whatever its name or type claims. */
export function sniff(b: Uint8Array): string | null {
  const text = (from: number, to: number) => String.fromCharCode(...b.subarray(from, to));
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b[0] === 0x89 && text(1, 4) === "PNG") return "image/png";
  if (text(0, 4) === "RIFF" && text(8, 12) === "WEBP") return "image/webp";
  if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return "video/webm";
  if (text(4, 8) === "ftyp") {
    const brand = text(8, 12);
    if (brand === "qt  ") return "video/quicktime";
    return /^(hei|hev|mif|msf|avi)/.test(brand) ? null : "video/mp4"; // HEIC and AVIF photos share the container
  }
  return null;
}

export function fileProblem(file: { name: string; size: number }, mime: string | null): string | null {
  const type = mime && typeOf(mime);
  if (!file.size) return `${file.name}: the file is empty.`;
  if (!type) return `${file.name}: use JPG, PNG, WEBP, MP4, WEBM or MOV.`;
  const max = type.kind === "image" ? MAX_IMAGE : MAX_VIDEO;
  return file.size > max ? `${file.name}: ${type.kind === "image" ? "images" : "videos"} can be up to ${max / MB} MB.` : null;
}

export async function hashOf(data: ArrayBuffer) {
  return [...new Uint8Array(await crypto.subtle.digest("SHA-256", data))].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export const sizeText = (bytes: number) => (bytes >= MB ? `${(bytes / MB).toLocaleString(currentLocale(), { maximumFractionDigits: 1 })} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);
export const spaceUsed = (files: Pick<MediaFile, "sizeBytes">[]) => files.reduce((sum, f) => sum + f.sizeBytes, 0);
export const foldersOf = (files: Pick<MediaFile, "folder">[]) => [...new Set(files.map((f) => f.folder).filter(Boolean))].sort((a, b) => a.localeCompare(b));

/** One spelling per folder: "ads" joins an existing "Ads". */
export function folderName(typed: string, existing: string[]) {
  const name = typed.replace(/\s+/g, " ").trim().slice(0, 60).trim();
  return existing.find((f) => f.toLowerCase() === name.toLowerCase()) ?? name;
}

/** The file's own extension, so a renamed file still opens after a download. */
export function downloadName(f: Pick<MediaFile, "name" | "mime">) {
  const extension = typeOf(f.mime)!.extension;
  const base = f.name.replace(/\.(jpe?g|png|webp|mp4|webm|mov)$/i, "").replace(/[\\/:*?"<>|\u0000-\u001f]/g, "-").trim() || "file";
  return `${base}.${extension}`;
}

export interface MediaFilter { q: string; kind: string; origin: string; /** "-" for files in no folder. */ folder: string; productId: string }
export const noFilter: MediaFilter = { q: "", kind: "", origin: "", folder: "", productId: "" };

export function filterMedia<T extends MediaFile>(files: T[], f: MediaFilter, productName: (id: string) => string) {
  const q = f.q.trim().toLowerCase();
  return files.filter((m) => (!f.kind || m.kind === f.kind) && (!f.origin || m.origin === f.origin)
    && (!f.folder || (f.folder === "-" ? !m.folder : m.folder === f.folder))
    && (!f.productId || m.productId === f.productId)
    && (!q || [m.name, m.folder, m.productId ? productName(m.productId) : ""].some((t) => t.toLowerCase().includes(q))));
}
