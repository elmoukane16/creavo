"use client";

import { AlertTriangle, CheckCircle2, Circle, Info, Loader2, RotateCcw, Sparkles } from "lucide-react";
import { useT } from "@/lib/i18n/use-t";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ProductImage } from "@/components/products/product-image";
import { CreatorAvatar } from "./creator-avatar";
import type { UgcDraft } from "./draft";
import { backgrounds, languages, videoTypes } from "@/lib/ugc/options";
import { voices } from "@/lib/ugc/voices";
import type { Product } from "@/lib/products/types";
import { useAccount } from "@/components/providers/account-provider";
import type { AiCreator, ProviderCapabilities, VideoGenerationJob } from "@/lib/ugc/types";
import { cn } from "@/lib/utils";

const frame: Record<UgcDraft["aspectRatio"], string> = { "9:16": "aspect-[9/16] max-w-[220px]", "1:1": "aspect-square max-w-[300px]", "16:9": "aspect-video max-w-full" };

interface Props {
  product: Product | null;
  creators: AiCreator[];
  draft: UgcDraft;
  script: string;
  capabilities: ProviderCapabilities | null;
  issues: string[];
  job: VideoGenerationJob | null;
  videoUrl: string | null;
  generating: boolean;
  onGenerate: () => void;
  onRetry: () => void;
}

export function PreviewPanel({ product, creators, draft, script, capabilities, issues, job, videoUrl, generating, onGenerate, onRetry }: Props) {
  const tr = useT();
  const creator = creators.find((c) => c.id === draft.creatorId);
  const type = videoTypes.find((t) => t.id === draft.videoType);
  const lang = languages.find((l) => l.code === draft.language);
  const voice = voices.find((v) => v.id === draft.voiceId);
  const bg = backgrounds.find((b) => b.id === draft.background);
  const unlimited = useAccount()?.isOwner ?? false;
  const credits = capabilities?.pricing ? Math.ceil(capabilities.pricing.creditsPerSecond * draft.durationSec) : null;
  const notGenerated = job?.status === "failed" && job.errorCode === "provider_not_configured";
  const real = job?.status === "completed" && Boolean(videoUrl);

  return (
    <Card className="p-5">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold">{tr("Video preview")}</h2>
        <Badge tone={real ? "success" : "accent"}>{real ? tr("Generated video") : tr("Demo preview")}</Badge>
      </div>

      <div className="mt-4 flex justify-center rounded-card bg-cream/50 p-4">
        {real ? (
          <video src={videoUrl!} controls className={cn("w-full rounded-field bg-black", frame[draft.aspectRatio])} />
        ) : (
          <div className={cn("relative w-full overflow-hidden rounded-field border border-line bg-surface", frame[draft.aspectRatio])} aria-label={tr("Demo composition preview")}>
            {product && <ProductImage product={product} className="absolute inset-0 size-full opacity-25" />}
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-3 text-center">
              {creator ? <CreatorAvatar creator={creator} className="size-20 rounded-full border-2 border-white shadow-sm" /> : <div className="size-20 rounded-full border border-dashed border-line bg-surface/80" />}
              <p className="text-xs font-medium">{creator ? creator.name : tr("No creator yet")}</p>
              {draft.subtitles && <span className="rounded bg-ink/85 px-2 py-0.5 text-[10px] text-paper">{tr("Subtitles on")}</span>}
            </div>
            <span className="absolute bottom-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-surface/95 px-2.5 py-1 text-[10px] text-muted shadow-sm">{tr("Layout preview — not a real video")}</span>
          </div>
        )}
      </div>

      <dl className="mt-4 divide-y divide-line text-sm">
        {([
          ["Product", product?.name ?? "—"], ["Creator", creator ? `${tr(creator.name)}${creator.isPlaceholder ? " (demo)" : ""}` : "—"], ["Style", tr(type?.label) ?? "—"],
          ["Language", tr(lang?.label) ?? "—"], ["Voice", voice ? `${tr(voice.label)} · ${draft.voiceSpeed.toFixed(2)}×${draft.voiceAccent ? ` · ${draft.voiceAccent}` : ""}` : "—"],
          ["Format", `${draft.durationSec}s · ${draft.aspectRatio}`], ["Background", tr(bg?.label) ?? "—"], ["Subtitles", draft.subtitles ? tr("On") : tr("Off")],
        ] as const).map(([k, v]) => <div key={k} className="flex justify-between gap-3 py-2"><dt className="shrink-0 text-muted">{tr(k)}</dt><dd className="min-w-0 truncate text-right font-medium">{v}</dd></div>)}
        {(unlimited || credits !== null) && <div className="flex justify-between gap-3 py-2"><dt className="text-muted">{tr("Estimated credits")}</dt><dd className="font-medium">{unlimited ? tr("Unlimited Credits") : credits}</dd></div>}
      </dl>

      <div className="mt-4">
        <p className="mb-1.5 text-xs font-medium text-muted">{tr("Script")}</p>
        {script ? (
          <p dir={lang?.rtl ? "rtl" : "ltr"} className="max-h-40 overflow-y-auto whitespace-pre-wrap rounded-field bg-cream/60 p-3 text-sm leading-relaxed">{script}</p>
        ) : (
          <p className="rounded-field border border-dashed border-line p-3 text-sm text-muted">{tr("No script yet.")}</p>
        )}
      </div>

      {capabilities && !capabilities.configured && (
        <p role="status" className="mt-4 flex items-start gap-2 rounded-field bg-accent-soft p-3 text-xs text-accent-ink">
          <Info className="mt-0.5 size-4 shrink-0" /> {tr("Development mode: no video provider is connected. You can build and save everything here, but no video will be produced.")}
        </p>
      )}

      {issues.length > 0 && (
        <ul className="mt-4 space-y-1.5 text-sm" aria-label={tr("Before you can generate")}>
          {issues.map((i) => <li key={i} className="flex items-start gap-2 text-muted"><Circle className="mt-1 size-3 shrink-0" />{tr(i)}</li>)}
        </ul>
      )}

      <Button variant="accent" size="lg" className="mt-5 w-full" onClick={onGenerate} disabled={issues.length > 0 || generating}>
        {generating ? <Loader2 className="animate-spin" /> : <Sparkles />}{tr("Generate video")}
      </Button>

      {job && (
        <div role="status" className="mt-4 rounded-field border border-line p-3 text-sm">
          {job.status === "queued" || job.status === "processing" ? (
            <p className="flex items-center gap-2"><Loader2 className="size-4 animate-spin text-accent" /> {job.status === "queued" ? tr("Pending…") : tr("Processing your video…")}</p>
          ) : job.status === "completed" ? (
            <p className="flex items-center gap-2 text-success"><CheckCircle2 className="size-4" /> {tr("Completed. The video is saved in your library.")}</p>
          ) : (
            <div className="space-y-2">
              <p className="flex items-start gap-2"><AlertTriangle className="mt-0.5 size-4 shrink-0 text-accent-ink" />
                <span>{notGenerated ? <><strong className="font-medium">{tr("Not generated.")}</strong> {tr(job.error)}</> : <><strong className="font-medium">{tr("Failed.")}</strong> {tr(job.error)}</>}</span></p>
              <p className="text-xs text-muted">{tr("Attempt {attempts}. Recorded in your library{x}.", { attempts: job.attempts, x: notGenerated ? tr(" so you can retry once a provider is connected") : "" })}</p>
              <Button variant="outline" size="sm" onClick={onRetry} disabled={generating}><RotateCcw /> {tr("Retry")}</Button>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}