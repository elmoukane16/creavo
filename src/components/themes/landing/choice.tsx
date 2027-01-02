import type { Axis } from "@/lib/shop/choices";
import { optionsOf } from "@/lib/shop/choices";
import { cn } from "@/lib/utils";
import type { Pieces } from "../shared/pieces";

/** Each version shown large, and a few words on the chosen one. The choice is the real one: the price and the form follow it. */
export function Choice({ p, axis, words, name, photoOf, shown }: { p: Pieces; axis: Axis; words: (value: string) => string; name: string; photoOf: (n: number | null | undefined, size: "s" | "l") => string; shown: React.ReactNode }) {
  const now = p.pieces[0][axis], values = optionsOf(p.variants, p.pieces[0]).find((o) => o.axis === axis)?.values ?? [], text = words(now);
  return (
    <>
      <fieldset className="mt-4"><legend className="sr-only">{name}</legend>
        <div className={cn("grid gap-2.5", values.length === 2 ? "grid-cols-2" : "grid-cols-3")}>{values.map((v) => { const src = photoOf(v.photo, "s"), off = v.state !== "ok"; return (
          <label key={v.value} className="t-choice t-tile flex-col rounded-2xl p-1.5 pb-2">
            <input type="radio" name={`choice-${axis}`} value={v.value} checked={now === v.value} disabled={off} onChange={() => p.pick("all", axis, v.value)} />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {src && <img src={src} alt="" width={180} height={180} loading="lazy" className={cn("mb-1.5 aspect-square w-full rounded-xl object-cover", off && "opacity-50")} />}
            <span className={cn("leading-tight", off && "line-through")}>{v.value}</span>{off && <span>{v.state === "soldOut" ? p.t.soldOut : p.t.notMade}</span>}
          </label>); })}</div>
      </fieldset>
      <div aria-live="polite" className={cn("mt-5 grid items-center gap-3", text && "grid-cols-[minmax(0,2fr)_minmax(0,3fr)]")}>
        {text && <p className="t-card px-4 py-3.5 leading-snug"><strong className="block text-lg font-semibold">{now}</strong>{text}</p>}
        <div key={now} className={text ? "h-60 @max-3xl:-mr-4" : "h-72"}>{shown}</div>
      </div>
    </>
  );
}
