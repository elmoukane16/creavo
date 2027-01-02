import { Check } from "lucide-react";
import type { BlockItem, Cut } from "@/lib/landing/blocks";
import { mediaUrl } from "@/lib/shop/links";

type Spot = BlockItem & { x: number; y: number };
const placed = (i: BlockItem): i is Spot => i.x !== undefined && i.y !== undefined;
/** Side labels need a narrow, upright product: they stand in the margins and never on it. */
export const SIDE = 31;
export const sideBySide = (cut: Cut | undefined, points: BlockItem[]) => { if (!cut || !points.length || !points.every(placed)) return false; const [l, t, r, b] = cut.box, wide = (r - l) * cut.ratio, tall = b - t; return tall > 0 && wide / tall < 0.66; };

/** The cut-out product in the middle, each label in the margin beside it, and a line that ends on the exact spot. */
export function SidePoints({ cut, points, alt }: { cut: Cut; points: BlockItem[]; alt: string }) {
  // Everything in percent of a square as wide as the page. The product gets the middle and almost all the height.
  const [l, t, r, b] = cut.box, wide = r - l, tall = (b - t) / cut.ratio, middle = 100 - 2 * SIDE - 4, scale = Math.min(middle / wide, 88 / tall);
  const left = 50 - ((l + r) / 2) * scale, top = 50 - (((t + b) / 2) / cut.ratio) * scale - 1;
  const spots = points.filter(placed).map((i) => ({ ...i, px: left + i.x * scale, py: top + (i.y / cut.ratio) * scale }));
  // The nearer side for each, so no line crosses the product (two at most on a side), then at least a label's height between two of them.
  const free = { left: -99, right: -99 }, count = { left: 0, right: 0 };
  const laid = [...spots].sort((a, c) => a.py - c.py).map((s) => { const near = s.px >= 50 ? "right" as const : "left" as const, side = count[near] < 2 ? near : near === "right" ? "left" as const : "right" as const; count[side]++; const y = Math.min(88, Math.max(free[side] + 30, 12, s.py)); free[side] = y; return { ...s, side, y }; });
  return (
    <div className="relative -mx-4 mt-3 aspect-square">
      <span aria-hidden className="absolute -translate-x-1/2 -translate-y-1/2 rounded-[50%]" style={{ left: `${left + cut.foot[0] * scale}%`, top: `${top + (b / cut.ratio) * scale}%`, width: `${cut.foot[1] * scale * 1.45}%`, height: `${Math.max(3.5, cut.foot[1] * scale * 0.17)}%`, background: "radial-gradient(closest-side, rgb(0 0 0 / 0.34), rgb(0 0 0 / 0.16) 45%, transparent)" }} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={mediaUrl(cut.path)} alt={alt} loading="lazy" className="absolute max-w-none" style={{ left: `${left}%`, top: `${top}%`, width: `${100 * scale}%` }} />
      <svg aria-hidden viewBox="0 0 100 100" className="absolute inset-0 size-full">{laid.map((s, i) => <line key={i} x1={s.px} y1={s.py} x2={s.side === "right" ? 100 - SIDE : SIDE} y2={s.y} stroke="var(--ink)" strokeWidth="0.45" />)}</svg>
      {laid.map((s, i) => <span key={i} data-point={s.title} aria-hidden className="absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-[var(--ink)]" style={{ left: `${s.px}%`, top: `${s.py}%` }} />)}
      {laid.map((s, i) => <p key={i} data-point-label className={`absolute -translate-y-1/2 rounded-2xl bg-white/95 px-2 py-2 leading-tight [overflow-wrap:anywhere] hyphens-auto ${s.side === "right" ? "right-[1%]" : "left-[1%]"}`} style={{ top: `${s.y}%`, width: `${SIDE - 1.5}%` }}><strong className="block font-semibold">{s.title}</strong>{s.text}</p>)}
    </div>
  );
}

/** For a whole photo or a wide product: a small dot on the exact part, and its number outside the product, on the nearest side. Without a chosen spot, no number is invented. */
export function Numbers({ points, box = [10, 10, 90, 90] }: { points: BlockItem[]; /** Where the product is, in percent. */ box?: Cut["box"] }) {
  const [l, t, r, b] = box, taken: [number, number][] = [], clear = (v: number) => Math.min(94, Math.max(6, v));
  const laid = points.flatMap((p, i) => {
    if (!placed(p)) return [];
    const sides = ([[p.y - t, clear(p.x), clear(t - 9), 0], [b - p.y, clear(p.x), clear(b + 9), 0], [p.x - l, clear(l - 9), clear(p.y), 1], [r - p.x, clear(r + 9), clear(p.y), 1]] as [number, number, number, 0 | 1][]).sort((m, n) => m[0] - n[0]);
    // The nearest side with room for it; otherwise a little further along the nearest one.
    const free = (x: number, y: number) => taken.every(([u, v]) => Math.hypot(u - x, v - y) > 14);
    const at = sides.slice(0, 2).find(([, x, y]) => free(x, y)) ?? sides[0]; let [, x, y] = at;
    for (let step = 0; step < 6 && !free(x, y); step++) if (at[3]) y = clear(y + 15); else x = clear(x + 15);
    taken.push([x, y]);
    return [{ n: i + 1, title: p.title, px: p.x, py: p.y, x, y }];
  });
  return <><svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full">{laid.map((s) => <line key={s.n} x1={s.px} y1={s.py} x2={s.x} y2={s.y} stroke="var(--ink)" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />)}</svg>
    {laid.map((s) => <span key={s.n} aria-hidden data-point={s.title} className="absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-[var(--ink)]" style={{ left: `${s.px}%`, top: `${s.py}%` }} />)}
    {laid.map((s) => <span key={`n${s.n}`} aria-hidden className="absolute grid size-8 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 border-white bg-[var(--ink)] font-semibold text-white" style={{ left: `${s.x}%`, top: `${s.y}%` }}>{s.n}</span>)}</>;
}
export function NumberList({ points }: { points: BlockItem[] }) {
  return <ul className="mt-4 space-y-3">{points.map((p, i) => <li key={i} className="flex items-start gap-3"><span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full bg-[var(--ink)] font-semibold text-white">{placed(p) ? i + 1 : <Check className="size-4" strokeWidth={3} />}</span><p className="min-w-0 pt-0.5 leading-snug"><strong className="font-semibold">{p.title}</strong>{p.text && <>, {p.text[0].toLowerCase()}{p.text.slice(1)}</>}</p></li>)}</ul>;
}
