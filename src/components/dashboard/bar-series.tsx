"use client";

import { useT } from "@/lib/i18n/use-t";
import * as React from "react";
import { currentLocale } from "@/lib/language-store";
import { axisMax, type Bucket } from "@/lib/dashboard/series";

const HEIGHT = 190;
const TOP = 8;
const BOTTOM = 22;

const day = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString(currentLocale(), { month: "short", day: "numeric", timeZone: "UTC" });
const period = (b: Bucket) => (b.from === b.to ? day(b.to) : `${day(b.from)} to ${day(b.to)}`);

/** Bars over time for one measure, with a hover label. The same numbers are in a table for screen readers. */
export function BarSeries({ data, title, color, format, axis }: {
  data: Bucket[]; title: string;
  /** A fill class, such as "fill-chart-orders". */
  color: string;
  format: (value: number) => string; axis: (value: number) => string;
}) {
  const tr = useT();
  const box = React.useRef<HTMLDivElement>(null);
  const [width, setWidth] = React.useState(0);
  const [hover, setHover] = React.useState<number | null>(null);

  React.useEffect(() => {
    if (!box.current) return;
    const observer = new ResizeObserver(([e]) => setWidth(e.contentRect.width));
    observer.observe(box.current);
    return () => observer.disconnect();
  }, []);
  React.useEffect(() => setHover(null), [data]);

  const max = axisMax(data.map((b) => b.value));
  const ticks = [0, max / 2, max];
  const left = 14 + Math.max(...ticks.map((t) => axis(t).length)) * 7;
  const slot = Math.max(0, width - left) / data.length;
  const bar = Math.min(26, Math.max(3, slot - (slot > 12 ? 6 : 2)));
  const base = HEIGHT - BOTTOM;
  const y = (v: number) => TOP + (base - TOP) * (1 - v / max);
  const every = Math.ceil(data.length / (width < 420 ? 4 : 6));
  const shown = hover === null ? null : data[hover];

  return (
    <div ref={box} className="relative mt-4" style={{ height: HEIGHT }} onPointerLeave={() => setHover(null)}>
      {width > 0 && (
        <svg width={width} height={HEIGHT} aria-hidden className="block">
          {ticks.map((t) => (
            <g key={t}>
              <line x1={left} x2={width} y1={y(t)} y2={y(t)} className={t ? "stroke-line/70" : "stroke-line"} />
              <text x={left - 8} y={y(t) + 4} textAnchor="end" className="fill-muted text-[11px]">{axis(t)}</text>
            </g>
          ))}
          {data.map((b, i) => {
            const x = left + i * slot + (slot - bar) / 2;
            const height = base - y(b.value);
            const r = Math.min(4, bar / 2, height);
            return (
              <g key={b.to}>
                {b.value > 0 && <path d={`M${x},${base}v${r - height}q0,${-r} ${r},${-r}h${bar - 2 * r}q${r},0 ${r},${r}v${height - r}z`} className={color} opacity={hover === null || hover === i ? 1 : 0.55} />}
                {(data.length - 1 - i) % every === 0 && (
                  <text x={i === data.length - 1 ? width : x + bar / 2} y={HEIGHT - 4} textAnchor={i === data.length - 1 ? "end" : "middle"} className="fill-muted text-[11px]">{day(b.to)}</text>
                )}
                <rect x={left + i * slot} y={0} width={slot} height={base} fill="transparent" onPointerEnter={() => setHover(i)} onPointerDown={() => setHover(i)} />
              </g>
            );
          })}
        </svg>
      )}
      {shown && hover !== null && (
        <div
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-full rounded-md border border-line bg-raised px-2.5 py-1.5 text-xs whitespace-nowrap text-mist"
          style={{ left: Math.min(width - 60, Math.max(60, left + (hover + 0.5) * slot)), top: Math.max(46, y(shown.value) - 6) }}
        >
          <span className="block text-[13px] font-semibold text-ink">{format(shown.value)}</span>{period(shown)}
        </div>
      )}
      <table className="sr-only">
        <caption>{tr(title)}</caption>
        <tbody>{data.map((b) => <tr key={b.to}><th scope="row">{period(b)}</th><td>{format(b.value)}</td></tr>)}</tbody>
      </table>
    </div>
  );
}
