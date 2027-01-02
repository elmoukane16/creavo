/**
 * What kind of photo this is, read on the merchant's device from a small copy: one product on a plain background, several things laid out,
 * the same product in several colours, or a busy background (a hand, a shop, clothes). Simple counting, no service and no cost.
 */
import { fromHex, toHex, toLch, type Lch } from "./palette.ts";

export interface Scene {
  kind: "one" | "versions" | "several" | "busy";
  /** How many separate things lie on a plain background. */ things: number;
  /** One colour for each version, from left to right. What all versions share, such as the box, does not count. */ colors: string[];
}
type Lab = [number, number, number];
const lab = (p: Lch): Lab => [p.l, p.c * Math.cos((p.h * Math.PI) / 180), p.c * Math.sin((p.h * Math.PI) / 180)];

export function readScene(data: Uint8ClampedArray, width: number, height: number): Scene {
  const size = width * height, at: Lab[] = new Array(size);
  for (let p = 0; p < size; p++) at[p] = lab(toLch(data[p * 4], data[p * 4 + 1], data[p * 4 + 2]));
  // The background, a little inside the border: some photos have a thin line around them.
  const inset = Math.max(2, Math.round(Math.min(width, height) * 0.02)), rim: number[] = [];
  for (let x = inset; x < width - inset; x++) rim.push(inset * width + x, (height - 1 - inset) * width + x);
  for (let y = inset; y < height - inset; y++) rim.push(y * width + inset, y * width + width - 1 - inset);
  const middle = (k: 0 | 1 | 2) => { const v = rim.map((p) => at[p][k]).sort((a, b) => a - b); return v[v.length >> 1]; }, back: Lab = [middle(0), middle(1), middle(2)];
  const like = (p: number) => Math.hypot(at[p][1] - back[1], at[p][2] - back[2]) < 0.035 && Math.abs(at[p][0] - back[0]) < 0.24;
  const plain = rim.filter(like).length / rim.length > 0.82;
  if (!plain) return { kind: "busy", things: 0, colors: [] };

  // From the border inwards over the background and its soft shadows; what is left are the things on it.
  const out = new Uint8Array(size), line: number[] = [];
  const visit = (p: number, from: number) => { if (out[p] || Math.hypot(at[p][1] - back[1], at[p][2] - back[2]) > 0.032 || Math.abs(at[p][0] - from) > 0.045) return; out[p] = 1; line.push(p); };
  for (const p of rim) if (like(p)) visit(p, at[p][0]);
  for (let head = 0; head < line.length; head++) { const p = line[head], x = p % width, l = at[p][0]; if (x + 1 < width) visit(p + 1, l); if (x) visit(p - 1, l); if (p + width < size) visit(p + width, l); if (p >= width) visit(p - width, l); }
  // A shadow caught between two things is background too, and would join them.
  for (let p = 0; p < size; p++) if (!out[p] && Math.hypot(at[p][1] - back[1], at[p][2] - back[2]) < 0.022 && at[p][0] < back[0] + 0.03 && at[p][0] > back[0] - 0.2) out[p] = 1;
  const seen = new Uint8Array(size), boxes: { l: number; r: number; t: number; b: number; n: number }[] = [];
  for (let s = 0; s < size; s++) {
    const sx = s % width, sy = (s - sx) / width;
    if (out[s] || seen[s] || sx <= inset || sy <= inset || sx >= width - 1 - inset || sy >= height - 1 - inset) continue;
    const q = [s], box = { l: width, r: 0, t: height, b: 0, n: 0 }; seen[s] = 1;
    for (let head = 0; head < q.length; head++) { const p = q[head], x = p % width, y = (p - x) / width; box.n++; box.l = Math.min(box.l, x); box.r = Math.max(box.r, x); box.t = Math.min(box.t, y); box.b = Math.max(box.b, y); for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const u = x + dx, v = y + dy, w = v * width + u; if (u > inset && v > inset && u < width - 1 - inset && v < height - 1 - inset && !out[w] && !seen[w]) { seen[w] = 1; q.push(w); } } }
    if (box.n > size * 0.003) boxes.push(box);
  }
  boxes.sort((a, b) => b.n - a.n);
  const total = boxes.reduce((s, b) => s + b.n, 0), first = boxes[0];
  if (!first) return { kind: "one", things: 0, colors: [] };
  // The same thing again beside the largest one: same size, same height in the photo.
  const same = (a: number, b: number) => Math.min(a, b) / Math.max(a, b) > 0.78;
  const twins = boxes.filter((b) => same(b.r - b.l, first.r - first.l) && same(b.b - b.t, first.b - first.t) && Math.abs(b.t + b.b - first.t - first.b) / 2 < height * 0.08).sort((a, b) => a.l - b.l);
  if (twins.length >= 2 && twins.reduce((s, b) => s + b.n, 0) > total * 0.45) {
    const cuts = twins.map((b, i) => [i ? (twins[i - 1].r + b.l) / 2 : 0, i + 1 < twins.length ? (b.r + twins[i + 1].l) / 2 : width]), key = (p: Lab) => `${Math.round(p[0] * 7)},${Math.round(p[1] * 28)},${Math.round(p[2] * 28)}`;
    const columns = cuts.map(([from, to]) => { const bins = new Map<string, { n: number; s: Lab }>(); let all = 0; for (let y = 0; y < height; y++) for (let x = Math.ceil(from); x < to; x++) { const p = y * width + x; if (out[p] || x <= inset || y <= inset || x >= width - inset || y >= height - inset) continue; all++; const k = key(at[p]), b = bins.get(k) ?? { n: 0, s: [0, 0, 0] as Lab }; b.n++; for (let i = 0; i < 3; i++) b.s[i] += at[p][i]; bins.set(k, b); } return { bins, all }; });
    const colors = columns.map(({ bins, all }, i) => {
      // What this version has more of than any other one.
      const own = [...bins].map(([k, b]) => ({ n: b.n / all - 1.15 * Math.max(...columns.filter((_, j) => j !== i).map((c) => (c.bins.get(k)?.n ?? 0) / c.all)), m: b.s.map((v) => v / b.n) as Lab })).filter((b) => b.n > 0.002).sort((a, b) => b.n - a.n);
      if (!own.length) return "";
      // Neighbouring tones of the same colour together.
      const groups: { n: number; m: Lab }[] = [];
      for (const b of own) { const g = groups.find((g) => Math.hypot(g.m[1] - b.m[1], g.m[2] - b.m[2]) < 0.045 && Math.abs(g.m[0] - b.m[0]) < 0.3); if (g) { g.m = g.m.map((v, j) => (v * g.n + b.m[j] * b.n) / (g.n + b.n)) as Lab; g.n += b.n; } else groups.push({ ...b }); }
      const [l, a, c] = groups.sort((a, b) => b.n - a.n)[0].m;
      return toHex({ l, c: Math.hypot(a, c), h: ((Math.atan2(c, a) * 180) / Math.PI + 360) % 360 });
    }).filter(Boolean);
    const far = (x: string, y: string) => { const a = lab(fromHex(x)), b = lab(fromHex(y)); return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) > 0.08; };
    if (colors.length === twins.length && colors.every((c, i) => colors.slice(i + 1).every((d) => far(c, d)))) return { kind: "versions", things: boxes.length, colors };
  }
  return { kind: boxes.length >= 3 ? "several" : "one", things: boxes.length, colors: [] };
}
