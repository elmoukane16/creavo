import type { Cut } from "@/lib/landing/blocks";
import { mediaUrl } from "@/lib/shop/links";
import { cn } from "@/lib/utils";

/** A product without its background, standing on a soft shadow drawn by the page. The box around it gives the size. */
export function Standing({ cut, alt, eager, className, children }: { cut: Cut; alt: string; eager?: boolean; className?: string; children?: React.ReactNode }) {
  const [x, width] = cut.foot, [, , , bottom] = cut.box;
  return (
    <div className={cn("grid size-full place-items-center [container-type:size]", className)}>
      <div className="relative" style={{ width: `min(100cqw, 100cqh * ${cut.ratio})`, aspectRatio: cut.ratio }}>
        <span aria-hidden className="absolute -translate-x-1/2 -translate-y-1/2 rounded-[50%]" style={{ left: `${x}%`, top: `${bottom}%`, width: `${Math.min(96, width * 1.45)}%`, height: `${Math.max(4, width * 0.17 * cut.ratio)}%`, background: "radial-gradient(closest-side, rgb(0 0 0 / 0.34), rgb(0 0 0 / 0.16) 45%, transparent)" }} />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={mediaUrl(cut.path)} alt={alt} width={1000} height={Math.round(1000 / cut.ratio)} {...(eager ? { fetchPriority: "high" as const } : { loading: "lazy" as const })} className="relative size-full" />
        {children}
      </div>
    </div>
  );
}
