/** What a buyer sees under "In the parcel": their own pieces in their own colours, or no picture at all. Never a photo that shows something else. */
import type { Choice } from "../shop/choices";
import type { ShopVariant } from "../shop/types";
import { choiceOf } from "./blocks.ts";

interface Chosen { count: number; pieces: Choice[]; variants: ShopVariant[] }
/** The merchant's own photo of the parcel. It shows one piece, in one version: it is right only for that order. */
export function parcelPhoto(b: { photo?: string; shows?: string }, { count, pieces, variants }: Chosen): string | undefined {
  const choice = choiceOf(variants);
  return b.photo && count === 1 && (!choice || b.shows === pieces[0][choice.axis]) ? b.photo : undefined;
}
/** One photo for each piece of the order. A photo shared by several versions shows them all, so it is right for none. `alone` is the photo of the product cut out by itself. */
export function piecePhotos({ pieces, variants }: Chosen, alone: string | undefined, idOf: (n: number | null | undefined) => string | undefined): string[] {
  if (pieces.length > 3) return [];
  const choice = choiceOf(variants);
  const ids = pieces.map((c) => {
    if (!choice) return alone;
    const own = variants.find((v) => v.color === c.color && v.size === c.size && v.model === c.model)?.photo;
    return own == null || variants.some((v) => v.photo === own && v[choice.axis] !== c[choice.axis]) ? undefined : idOf(own);
  });
  return ids.every((x): x is string => !!x) ? ids : [];
}
