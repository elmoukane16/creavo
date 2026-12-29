import type { AssetKind } from "@/lib/assets/types";
import type { GenerationKind } from "./types";

export const assetKindFor: Record<GenerationKind, AssetKind> = {
  "ugc-video": "video",
  "product-video": "video",
  image: "image",
  copy: "copy",
  "product-description": "copy",
  "landing-page": "landing-page",
};