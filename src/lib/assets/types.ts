export type AssetKind = "video" | "image" | "copy" | "landing-page";

export interface GeneratedAsset {
  id: string;
  productId: string;
  kind: AssetKind;
  title: string;
  /** Which tool produced it, e.g. "ugc-video", "product-video", "image", "copy", "product-description". */
  source: string;
  status: "processing" | "completed" | "failed";
  /** Media URL (video / image) or landing page URL. */
  url?: string;
  /** Generated text for copy assets. */
  text?: string;
  creditsUsed?: number;
  /** Set for assets produced by a UGC project. */
  projectId?: string;
  thumbnailUrl?: string;
  durationSec?: number;
  language?: string;
  createdAt: string;
}

export type AssetInput = Omit<GeneratedAsset, "id" | "createdAt">;

export const assetKinds: { kind: AssetKind; label: string; plural: string; toolHref: string; toolLabel: string }[] = [
  { kind: "video", label: "Video", plural: "Videos", toolHref: "/ugc-studio", toolLabel: "AI UGC Studio" },
  { kind: "image", label: "Image", plural: "Images", toolHref: "/image-studio", toolLabel: "AI Image Generator" },
  { kind: "copy", label: "Copy", plural: "Copy", toolHref: "/copywriter", toolLabel: "AI Copywriter" },
  { kind: "landing-page", label: "Landing page", plural: "Landing pages", toolHref: "/landing-pages", toolLabel: "Landing Page Builder" },
];