"use client";

import { UserRound } from "lucide-react";
import { useT } from "@/lib/i18n/use-t";
import { cn } from "@/lib/utils";
import type { AiCreator } from "@/lib/ugc/types";

/**
 * Illustrated DEMO placeholder (flat, generic, not a real person). When the provider supplies a
 * licensed previewUrl it is shown instead.
 */
export function CreatorAvatar({ creator, className }: { creator: AiCreator; className?: string }) {
  const tr = useT();
  if (creator.previewUrl) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={creator.previewUrl} alt={tr("{name} preview", { name: tr(creator.name) })} className={cn("object-cover", className)} />;
  }
  const l = creator.look;
  if (!l) {
    return (
      <div className={cn("grid place-items-center bg-cream text-ink/60", className)} role="img" aria-label={tr("{name} (demo placeholder)", { name: tr(creator.name) })}>
        <UserRound className="size-1/2" strokeWidth={1.5} />
      </div>
    );
  }
  return (
    <svg viewBox="0 0 100 125" preserveAspectRatio="xMidYMid slice" className={cn("block", className)} role="img" aria-label={tr("{name} (demo placeholder illustration)", { name: tr(creator.name) })}>
      <rect width="100" height="125" fill={creator.gender === "female" ? "#d5dbea" : "#c3cbde"} />
      {(l.hairStyle === "long") && <path d="M27 54 C26 18 74 18 73 54 L77 104 L23 104Z" fill={l.hair} />}
      <path d="M6 125 C6 100 26 90 50 90 C74 90 94 100 94 125Z" fill={l.top} />
      <rect x="43" y="74" width="14" height="20" rx="6" fill={l.skin} />
      {l.hairStyle === "bun" && <circle cx="50" cy="20" r="10" fill={l.hair} />}
      <ellipse cx="50" cy="55" rx="19" ry="23" fill={l.skin} />
      {l.hairStyle === "curly" && [28, 36, 46, 56, 66, 74].map((x, i) => <circle key={x} cx={x} cy={i % 2 ? 34 : 38} r="9" fill={l.hair} />)}
      {(l.hairStyle === "short" || l.hairStyle === "long" || l.hairStyle === "bun") && <path d="M30 54 C27 26 73 26 70 54 C63 42 38 41 30 54Z" fill={l.hair} />}
      {l.hairStyle === "cap" && <><path d="M30 50 C30 28 70 28 70 50Z" fill={l.top} /><rect x="28" y="48" width="44" height="5" rx="2.5" fill={l.top} /><path d="M70 49 H88 C88 53 84 54 70 54Z" fill={l.top} /></>}
      <circle cx="43" cy="56" r="1.8" fill="#2b2b2b" /><circle cx="57" cy="56" r="1.8" fill="#2b2b2b" />
      <path d="M44 66 Q50 70 56 66" fill="none" stroke="#2b2b2b" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}