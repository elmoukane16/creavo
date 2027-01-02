/** The shop themes. A theme decides colours, type and layout only: prices, stock and the order form belong to STORAVID. */
export type ThemeId = "pousse" | "peche" | "bazar" | "seve" | "velours" | "nid" | "affiche";

export interface Theme {
  id: ThemeId; name: string;
  /** For the merchant's list. */
  hint: string;
  /** Only finished themes are offered. */
  ready: boolean;
  /** The page's own light colour, which a photo's edge colour is softened towards. */
  paper: string;
  /** For the browser's bar. */
  bar: string;
  hero: { phone: string; desktop: string };
}

export const THEMES: Theme[] = [
  { id: "pousse", name: "Pousse", hint: "Fresh care: lime, cream and soft yellow", ready: true, paper: "#f6f8ea", bar: "#bfe63b", hero: { phone: "/themes/pousse/hero-phone.webp", desktop: "/themes/pousse/hero-desktop.webp" } },
];
export const readyThemes = THEMES.filter((t) => t.ready);
/** Undefined for a shop without a theme, and for a theme this version does not have: both use the earlier design. */
export const themeOf = (id: string | undefined) => readyThemes.find((t) => t.id === id);

const parts = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
export function luminance(hex: string) {
  const [r, g, b] = parts(hex).map((v) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export const contrast = (a: string, b: string) => { const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
const mix = (a: string, b: string, share: number) => `#${parts(a).map((v, i) => Math.round(v * share + parts(b)[i] * (1 - share)).toString(16).padStart(2, "0")).join("")}`;

/** The page's colour behind a photo: close to the photo's edge, and always light enough to read on. */
export function safeTint(edge: string | undefined, theme: Theme): string {
  if (!edge || !/^#[0-9a-f]{6}$/.test(edge)) return theme.paper;
  for (const share of [1, 0.8, 0.6, 0.4, 0.25, 0.1]) { const tint = mix(edge, theme.paper, share); if (luminance(tint) >= 0.62) return tint; }
  return theme.paper;
}
