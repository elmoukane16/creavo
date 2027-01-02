import type { PublicLanding } from "@/lib/landing/blocks";
import { mediaUrl } from "@/lib/shop/links";

type Source = Pick<PublicLanding, "photos" | "cutouts">;
/** The address of a picture named in a block: a product photo, one from STORAVID's library, or a file of the public folder. */
export function pictureOf(ref: string | undefined, { photos, cutouts }: Source, size: "s" | "l" = "l", cut = false): string {
  if (!ref) return "";
  if (ref.startsWith("lib:")) return `/themes/library/${ref.slice(4)}.webp`;
  if (cut && cutouts[ref]) return mediaUrl(cutouts[ref].path);
  return photos[ref] ? mediaUrl(photos[ref][size]) : ref.includes("/") ? mediaUrl(ref) : "";
}
