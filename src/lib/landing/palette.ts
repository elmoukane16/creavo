/** The page takes the colour of the product. Worked out once in the merchant's browser, kept with the page, never on a buyer's phone. */
import { contrast } from "../themes/registry.ts";

export type Mood = "soft" | "vivid" | "deep";
export interface Tokens { top: string; middle: string; paper: string; glowA: string; glowB: string; buttonA: string; buttonB: string; onButton: string; ink: string; muted: string; darkA: string; darkB: string; chosen: string }
export interface Palette { source?: "auto" | "hand" | "theme"; color?: string; mood?: Mood; tokens?: Partial<Tokens>; /** With "the page changes with the chosen colour": one set per colour name. */ byColor?: Record<string, Partial<Tokens>> }
export type Lch = { l: number; c: number; h: number };

const linear = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const gamma = (v: number) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
export function toLch(r: number, g: number, b: number): Lch {
  const [x, y, z] = [r, g, b].map((v) => linear(v / 255));
  const l = Math.cbrt(0.4122214708 * x + 0.5363325363 * y + 0.0514459929 * z), m = Math.cbrt(0.2119034982 * x + 0.6806995451 * y + 0.1073969566 * z), s = Math.cbrt(0.0883024619 * x + 0.2817188376 * y + 0.6299787005 * z);
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return { l: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, c: Math.hypot(A, B), h: (Math.atan2(B, A) * 180 / Math.PI + 360) % 360 };
}
function rgb({ l, c, h }: Lch): number[] {
  const a = c * Math.cos(h * Math.PI / 180), b = c * Math.sin(h * Math.PI / 180);
  const L = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3, M = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3, S = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * L - 3.3077115913 * M + 0.2309699292 * S, -1.2684380046 * L + 2.6097574011 * M - 0.3413193965 * S, -0.0041960863 * L - 0.7034186147 * M + 1.707614701 * S];
}
/** The nearest colour a screen can show: the lightness and the hue stay, the strength gives way. */
export function toHex(lch: Lch): string {
  let c = lch.c, v = rgb(lch);
  while (c > 0 && v.some((x) => x < -0.0005 || x > 1.0005)) { c = Math.max(0, c - 0.004); v = rgb({ ...lch, c }); }
  return `#${v.map((x) => Math.round(Math.min(1, Math.max(0, gamma(Math.min(1, Math.max(0, x))))) * 255).toString(16).padStart(2, "0")).join("")}`;
}
export const fromHex = (hex: string): Lch => toLch(parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16));

/** Darkens or lightens a colour just enough to be read on every one of these backgrounds. */
function readable(start: Lch, backs: string[], least: number): string {
  for (let l = start.l; l >= 0; l -= 0.01) { const hex = toHex({ ...start, l }); if (backs.every((b) => contrast(hex, b) >= least)) return hex; }
  return "#000000";
}

/** All the colours of a page from one. The page is always lighter than the product, and every text on it reaches 4.5. */
export function paletteOf(color: string, mood: Mood = "soft"): Tokens {
  const p = fromHex(color), grey = p.c < 0.035;
  const warm = grey ? 85 : p.h, strength = (most: number) => (grey ? 0.012 : Math.min(most, Math.max(0.035, p.c * 0.75)));
  const level = { soft: 0.9, vivid: 0.85, deep: 0.78 }[mood];
  const topL = Math.min(0.955, Math.max(level, p.l + 0.12));
  const top = toHex({ l: topL, c: strength({ soft: 0.085, vivid: 0.14, deep: 0.12 }[mood]), h: warm });
  const middle = toHex({ l: Math.min(0.965, topL + 0.035), c: strength(0.055), h: warm });
  const paper = toHex({ l: 0.975, c: grey ? 0.006 : 0.016, h: warm });
  // Two soft lights: the product's own hue, and its neighbour.
  const glowA = toHex({ l: 0.92, c: grey ? 0.014 : 0.06, h: (warm + 50) % 360 }), glowB = toHex({ l: Math.max(0.86, topL - 0.01), c: strength(0.09), h: warm });
  const backs = [top, middle, paper, glowA, glowB, "#ffffff"];
  const ink = readable({ l: 0.27, c: grey ? 0.012 : Math.min(0.07, p.c * 0.5), h: warm }, backs, 8);
  const muted = readable({ l: 0.42, c: grey ? 0.012 : Math.min(0.05, p.c * 0.4), h: warm }, backs, 4.8);
  // The button keeps the product's colour. White is used when a slightly darker button carries it, dark text otherwise.
  const own = { l: Math.min(0.74, Math.max(mood === "deep" ? 0.3 : 0.42, p.l)), c: grey ? 0.015 : p.c, h: warm };
  // Oranges and yellows turn brown when darkened; greens, blues and pinks can give more.
  const room = warm > 30 && warm < 115 ? 11 : 20;
  const white = Array.from({ length: room }, (_, i) => ({ ...own, l: own.l - i * 0.01 })).find((x) => contrast(toHex(x), "#ffffff") >= 4.6);
  let button = white && !grey ? white : own, onButton = "#ffffff";
  if (grey) button = { l: 0.27, c: 0.015, h: warm };
  else if (!white) { onButton = ink; for (button = { ...own }; contrast(toHex({ ...button, l: button.l - 0.04 }), onButton) < 4.6 && button.l < 0.9;) button = { ...button, l: button.l + 0.01 }; }
  const buttonB = toHex({ ...button, l: button.l - 0.04 });
  return { top, middle, paper, glowA, glowB, buttonA: toHex(button), buttonB, onButton, ink, muted,
    darkA: toHex({ l: 0.37, c: grey ? 0.012 : Math.min(0.11, p.c * 0.7), h: warm }), darkB: toHex({ l: 0.23, c: grey ? 0.01 : Math.min(0.06, p.c * 0.45), h: warm }), chosen: toHex({ l: Math.min(0.95, topL + 0.02), c: strength(0.07), h: warm }) };
}

/** As styles for the page. Empty for a page that keeps its theme's colours. */
export function paletteStyle(t: Partial<Tokens> | undefined): Record<string, string> {
  if (!t?.top || !t.ink) return {};
  return { "--ink": t.ink, "--muted": t.muted!, "--line": `${t.ink}2b`, "--field-line": t.muted!, "--t-paper": t.paper!, "--t-strong": t.top, "--t-middle": t.middle!, "--t-glow-a": t.glowA!, "--t-glow-b": t.glowB!, "--t-clear": `${t.paper}00`, "--t-card": "#ffffffa8",
    "--t-button": `linear-gradient(100deg, ${t.buttonA}, ${t.buttonB})`, "--t-on-button": t.onButton!, "--t-dark": `linear-gradient(160deg, ${t.darkA}, ${t.darkB})`, "--t-on-dark": "#ffffff", "--t-chosen": `linear-gradient(135deg, ${t.chosen}, ${t.paper})`, "--t-chosen-line": t.ink, "--t-pill": `linear-gradient(135deg, ${t.chosen}, ${t.paper})`, "--t-on-pill": t.ink };
}

const NAMES: [number, string][] = [[18, "pink"], [45, "red"], [75, "orange"], [115, "yellow"], [165, "green"], [225, "turquoise"], [285, "blue"], [325, "purple"], [361, "pink"]];
/** A plain word for a colour, to tell the merchant what was found. */
export function colorName(hex: string): string {
  const { l, c, h } = fromHex(hex);
  if (c < 0.035) return l > 0.85 ? "white" : l < 0.32 ? "black" : "grey";
  if (c < 0.075 && l > 0.72 && h > 55 && h < 110) return "beige";
  return h > 30 && h < 90 && l < 0.5 ? "brown" : NAMES.find(([most]) => h < most)![1];
}

/** The elegant palette without a colour, always offered. */
export const NEUTRAL = "#3a3a38";
export interface Detected { kind: "color" | "neutral" | "many"; color: string; /** Every colour found, strongest first, for the merchant to choose from. */ found: string[] }
/**
 * The product's colour in a small copy of its photo. The edge tells what the background is; white, black, grey, skin and shadows
 * are left out; and what stands in the middle counts more than what decorates the sides.
 */
export function detectColor(data: Uint8ClampedArray, width: number, height: number): Detected {
  const at = (x: number, y: number) => { const i = (y * width + x) * 4; return data[i + 3] < 40 ? null : toLch(data[i], data[i + 1], data[i + 2]); };
  const edge: Lch[] = [];
  for (let x = 0; x < width; x++) for (const y of [0, 1, height - 2, height - 1]) { const p = at(x, y); if (p) edge.push(p); }
  for (let y = 0; y < height; y++) for (const x of [0, 1, width - 2, width - 1]) { const p = at(x, y); if (p) edge.push(p); }
  // A hundred points of the edge say as much as all of them, and keep an old phone quick.
  const flat = (p: Lch) => ({ l: p.l, a: p.c * Math.cos(p.h * Math.PI / 180), b: p.c * Math.sin(p.h * Math.PI / 180) });
  const rim = edge.filter((_, i) => i % Math.max(1, Math.floor(edge.length / 100)) === 0).map(flat);
  const behind = (p: Lch) => { const q = flat(p); let n = 0; for (const e of rim) if (Math.abs(q.l - e.l) < 0.3 && (q.a - e.a) ** 2 + (q.b - e.b) ** 2 < 0.001225) n++; return rim.length > 0 && n / rim.length > 0.12; };
  const bins = Array.from({ length: 24 }, () => ({ w: 0, l: 0, a: 0, b: 0 }));
  let seen = 0, coloured = 0, skin = 0;
  const skinBins = bins.map((b) => ({ ...b }));
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const p = at(x, y);
    if (!p || behind(p)) continue;
    const dx = (x + 0.5) / width - 0.5, dy = (y + 0.5) / height - 0.5, near = Math.exp(-(dx * dx * 14 + dy * dy * 5));
    seen += near;
    if (p.c < 0.045 || p.l > 0.96 || p.l < 0.2) continue;
    const w = near * Math.min(1, p.c / 0.12), isSkin = p.h > 28 && p.h < 80 && p.c < 0.105 && p.l > 0.5;
    const bin = (isSkin ? skinBins : bins)[Math.floor(p.h / 15) % 24];
    bin.w += w; bin.l += p.l * w; bin.a += p.c * Math.cos(p.h * Math.PI / 180) * w; bin.b += p.c * Math.sin(p.h * Math.PI / 180) * w;
    if (isSkin) skin += w; else coloured += w;
  }
  // Skin tones count only when nothing else has a colour: a beige bag is a product too.
  const use = coloured < 0.03 * seen && skin > 0.25 * seen ? skinBins : bins, sum = use === bins ? coloured : skin;
  const groups = use.map((b, i) => { const n = use[(i + 1) % 24], w = b.w + n.w; return { i, w, lch: w ? { l: (b.l + n.l) / w, c: Math.hypot(b.a + n.a, b.b + n.b) / w, h: (Math.atan2(b.b + n.b, b.a + n.a) * 180 / Math.PI + 360) % 360 } : { l: 0, c: 0, h: 0 } }; }).sort((a, b) => b.w - a.w);
  const kept: typeof groups = [];
  for (const g of groups) if (g.w > 0.12 * sum && g.w > 0.02 * seen && !kept.some((k) => Math.min(Math.abs(k.lch.h - g.lch.h), 360 - Math.abs(k.lch.h - g.lch.h)) < 35)) kept.push(g);
  const found = kept.slice(0, 5).map((g) => toHex({ ...g.lch, c: g.lch.c * 1.08 }));
  if (!found.length || sum < 0.05 * seen) return { kind: "neutral", color: NEUTRAL, found };
  return { kind: kept.length > 1 && kept[1].w > 0.62 * kept[0].w ? "many" : "color", color: found[0], found };
}
