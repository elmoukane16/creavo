"use client";

import * as React from "react";
import { Sparkles, Info, Loader2, Clapperboard, Film, ImageIcon, PenLine, FileText } from "lucide-react";
import { useT } from "@/lib/i18n/use-t";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/shared/empty-state";
import { AiNotConfiguredError, AiRequestError, generate } from "@/lib/ai/client";
import { useAccount } from "@/components/providers/account-provider";
import type { GenerationJob, GenerationKind } from "@/lib/ai/types";
import { cn } from "@/lib/utils";
import { assetRepository } from "@/lib/assets";
import { assetKindFor } from "@/lib/ai/asset-mapping";

const icons = { ugc: Clapperboard, video: Film, image: ImageIcon, copy: PenLine, description: FileText };

type Status = "idle" | "loading" | "not-configured" | "error" | "no-product" | "done";

interface Props {
  kind: GenerationKind;
  controls: React.ReactNode;
  submitLabel: string;
  creditCost: number;
  outputIcon: keyof typeof icons;
  outputTitle: string;
  outputHint: string;
  /** Tailwind aspect class for the output preview. */
  aspect?: string;
}

/**
 * Shared two-pane studio layout: controls on the left, output on the right.
 * Submitting posts to /api/ai/generate. No output is ever simulated.
 */
export function StudioWorkbench({ kind, controls, submitLabel, creditCost, outputIcon, outputTitle, outputHint, aspect = "aspect-video" }: Props) {
  const tr = useT();
  const [status, setStatus] = React.useState<Status>("idle");
  const [job, setJob] = React.useState<GenerationJob | null>(null);
  const [message, setMessage] = React.useState("");
  const account = useAccount();

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const input: Record<string, string> = {};
    data.forEach((v, k) => { if (typeof v === "string") input[k] = v; });
    if (!input.product) { setStatus("no-product"); return; }
    setStatus("loading");
    setMessage("");
    try {
      const result = await generate({ kind, input });
      setJob(result);
      // Record the finished job in the product's project history.
      await assetRepository.add({
        productId: input.product, kind: assetKindFor[kind], source: kind,
        title: result.outputText?.slice(0, 60) ?? `${submitLabel} result`,
        status: result.status === "failed" ? "failed" : result.status === "completed" ? "completed" : "processing",
        url: result.outputUrl, text: result.outputText, creditsUsed: result.creditsUsed,
      }).catch(() => undefined);
      setStatus("done");
    } catch (err) {
      if (err instanceof AiRequestError) setMessage(err.message);
      setStatus(err instanceof AiNotConfiguredError ? "not-configured" : "error");
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
      <form onSubmit={onSubmit}>
        <Card>
          <CardContent className="space-y-5">
            {controls}
            <div className="border-t border-line pt-5">
              <Button type="submit" variant="accent" size="lg" className="w-full" disabled={status === "loading"}>
                {status === "loading" ? <Loader2 className="animate-spin" /> : <Sparkles />}
                {tr(submitLabel)}
              </Button>
              <p className="mt-2.5 text-center text-xs text-muted">{account?.isOwner ? tr("Unlimited Credits") : tr("Uses about {creditCost} credits per generation", { creditCost })}</p>
            </div>
          </CardContent>
        </Card>
      </form>

      <Card className="flex min-h-[420px] flex-col">
        <CardContent className="flex flex-1 flex-col gap-4">
          <div className={cn("grid w-full flex-1 place-items-center rounded-field border border-dashed border-line bg-cream/40", aspect === "aspect-video" ? "min-h-64" : "")}>
            {status === "done" && job?.outputText ? (
              <p className="w-full whitespace-pre-wrap p-5 text-sm leading-relaxed">{job.outputText}</p>
            ) : status === "done" && job?.outputUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={job.outputUrl} alt={tr("Generated output")} className="max-h-full rounded-field" />
            ) : (
              <EmptyState icon={icons[outputIcon]} title={tr(outputTitle)} description={tr(outputHint)} />
            )}
          </div>

          {status === "not-configured" && (
            <p role="status" className="flex items-start gap-2 rounded-field bg-cream p-3 text-sm text-ink">
              <Info className="mt-0.5 size-4 shrink-0" />
              <span>
                {tr("No AI provider is connected yet, so nothing was generated and no credits were used.")}{" "}
                <code className="rounded bg-surface/70 px-1 text-xs">src/lib/ai/registry.ts</code>
              </span>
            </p>
          )}
          {status === "no-product" && (
            <p role="alert" className="rounded-field bg-danger-soft p-3 text-sm text-danger">{tr("Select a product first. STORAVID tools generate from a saved product profile.")}</p>
          )}
          {status === "error" && (
            <Notice tone="info" role="alert">{tr(message) || tr("Something went wrong. Please try again.")}</Notice>
          )}
        </CardContent>
      </Card>
    </div>
  );
}