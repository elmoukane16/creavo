export type MediaKind = "image" | "video";
export type MediaOrigin = "upload" | "image-ad" | "generated";

export interface MediaFile {
  id: string;
  name: string;
  kind: MediaKind;
  origin: MediaOrigin;
  /** Empty when it is in no folder. */
  folder: string;
  productId: string | null;
  path: string;
  thumbPath: string | null;
  mime: string;
  sizeBytes: number;
  width: number | null;
  height: number | null;
  seconds: number | null;
  hash: string;
  createdAt: string;
}
/** With a temporary link to its small preview. */
export interface MediaItem extends MediaFile { thumbUrl: string | null }

export const ORIGINS: { id: MediaOrigin; label: string }[] = [
  { id: "upload", label: "Uploaded" }, { id: "image-ad", label: "Image ad" }, { id: "generated", label: "Generated" },
];
