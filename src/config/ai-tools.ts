import { Clapperboard, Film, ImageIcon, PenLine, FileText, LayoutTemplate, type LucideIcon } from "lucide-react";

export interface AiTool {
  id: string;
  label: string;
  description: string;
  href: string;
  icon: LucideIcon;
  output: string;
}

export const aiTools: AiTool[] = [
  { id: "ugc", label: "AI UGC Studio", description: "Creator-style videos that present this product to your audience.", href: "/ugc-studio", icon: Clapperboard, output: "Video" },
  { id: "video", label: "AI Product Video", description: "Cinematic short films built from your product photos.", href: "/video-studio", icon: Film, output: "Video" },
  { id: "image", label: "AI Image Generator", description: "Studio shots, lifestyle scenes and ad creatives.", href: "/image-studio", icon: ImageIcon, output: "Images" },
  { id: "copy", label: "AI Copywriter", description: "Ads, emails and scripts in your target language and tone.", href: "/copywriter", icon: PenLine, output: "Copy" },
  { id: "description", label: "AI Product Description", description: "SEO-ready product descriptions from your saved profile.", href: "/product-description", icon: FileText, output: "Copy" },
  { id: "page", label: "Landing Page Builder", description: "A high-converting page assembled from this product.", href: "/landing-pages", icon: LayoutTemplate, output: "Page" },
];

/** Every tool receives the product via ?product=<id>. */
export function toolHref(tool: AiTool, productId: string) {
  return `${tool.href}?product=${encodeURIComponent(productId)}`;
}