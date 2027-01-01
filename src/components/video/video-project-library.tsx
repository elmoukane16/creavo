"use client";

import * as React from "react";
import { Download, Film, Loader2, Pencil, RotateCcw, Sparkles, Trash2 } from "lucide-react";
import { useT } from "@/lib/i18n/use-t";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/shared/empty-state";
import { StatusBadge } from "@/components/shared/status-badge";
import { ProductImage } from "@/components/products/product-image";
import type { GeneratedAsset } from "@/lib/assets/types";
import type { Product } from "@/lib/products/types";
import type { VideoGenerationJob } from "@/lib/ugc/types";
import { videoRepository } from "@/lib/video/repository";
import { submitVideo } from "@/lib/video/service";
import type { VideoProject } from "@/lib/video/types";
import { LibraryFilters } from "@/components/ugc/library-filters";
import { concepts } from "@/lib/video/options";
import { formatDate } from "@/lib/utils";

export function videoStatus(job?: VideoGenerationJob, saved: VideoProject["status"] = "draft") {
  // Job history is kept per browser; elsewhere fall back to the status saved on the project.
  if (!job) return saved === "draft" ? "Draft" : saved === "completed" ? "Completed" : saved === "failed" ? "Not generated" : "Pending";
  if (job.status === "failed") return job.errorCode === "provider_not_configured" ? "Not generated" : "Failed";
  return job.status === "completed" ? "Completed" : job.status === "processing" ? "Processing" : "Pending";
}

export function VideoProjectLibrary({ ownerId, projects, jobs, assets, products, onOpen, onChanged, onCreate }: {
  ownerId: string; projects: VideoProject[]; jobs: VideoGenerationJob[]; assets: GeneratedAsset[]; products: Product[];
  onOpen: (p: VideoProject) => void; onChanged: () => Promise<void>; onCreate: () => void;
}) {
  const tr = useT();
  const [toDelete, setToDelete] = React.useState<VideoProject | null>(null);
  const [busy, setBusy] = React.useState<string | null>(null);
  const [search, setSearch] = React.useState("");
  const [status, setStatus] = React.useState("all");
  const [error, setError] = React.useState<string | null>(null);

  async function run(id: string, action: () => Promise<unknown>) {
    setBusy(id); setError(null);
    try { await action(); await onChanged(); }
    catch (e) { setError(e instanceof Error ? e.message : "Something went wrong."); }
    finally { setBusy(null); }
  }

  if (!projects.length) {
    return (
      <Card>
        <EmptyState icon={Film} title={tr("No video projects yet")} description={tr("Drafts and generation requests are saved here.")}>
          <Button variant="accent" onClick={onCreate}><Sparkles /> {tr("Create a product video")}</Button>
        </EmptyState>
      </Card>
    );
  }

  const statusOf = (p: VideoProject) => videoStatus(jobs.find((j) => j.projectId === p.id), p.status);
  const rows = projects.filter((p) => p.title.toLowerCase().includes(search.trim().toLowerCase()) && (status === "all" || statusOf(p) === status));

  return (
    <>
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted">{rows.length === 1 ? tr("1 project") : tr("{n} projects", { n: rows.length })}</p>
        <div className="flex flex-col gap-3 sm:flex-row"><LibraryFilters search={search} onSearch={setSearch} status={status} onStatus={setStatus} /></div>
      </div>
      {error && <p role="alert" className="mb-4 rounded-field bg-danger-soft p-3 text-sm text-danger">{tr(error)}</p>}
      <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {rows.map((p, i) => {
          const job = jobs.find((j) => j.projectId === p.id);
          const asset = assets.find((a) => a.projectId === p.id && a.url);
          const product = products.find((x) => x.id === p.productId);
          return (
            <li key={p.id}>
              <Card className="flex h-full flex-col overflow-hidden">
                <div className="relative">
                  {asset?.url ? <video src={asset.url} controls className="aspect-video w-full bg-ink" />
                    : product ? <ProductImage product={product} seed={i} className="aspect-video w-full" /> : <div className="aspect-video bg-cream" />}
                  <div className="absolute right-2.5 top-2.5"><StatusBadge status={statusOf(p)} /></div>
                </div>
                <div className="flex flex-1 flex-col p-4">
                  <p className="truncate text-sm font-semibold">{p.title}</p>
                  <p className="mt-0.5 truncate text-xs text-muted">{product?.name ?? tr("Deleted product")} · {tr("Updated {date}", { date: formatDate(p.updatedAt) })}</p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    <Badge tone="outline">{tr(concepts.find((c) => c.id === p.concept)?.label)}</Badge>
                    <Badge tone="outline">{p.durationSec}s · {p.aspectRatio}</Badge>
                    <Badge tone="outline">{tr("{length} scenes", { length: p.scenes.length })}</Badge>
                  </div>
                  {job?.status === "failed" && job.error && <p className="mt-2 text-xs text-accent-ink">{tr(job.error)}</p>}
                  <div className="mt-auto flex flex-wrap gap-2 pt-4">
                    <Button size="sm" variant="outline" onClick={() => onOpen(p)} disabled={!product}><Pencil /> {tr("Edit")}</Button>
                    <Button size="sm" variant="outline" disabled={!product || busy === p.id} onClick={() => product && void run(p.id, () => submitVideo(p, product, job))}>
                      {busy === p.id ? <Loader2 className="animate-spin" /> : <RotateCcw />}{job?.status === "failed" ? tr("Retry") : job ? tr("Regenerate") : tr("Generate")}
                    </Button>
                    {asset?.url
                      ? <Button size="sm" variant="outline" asChild><a href={asset.url} download target="_blank" rel="noreferrer"><Download /> {tr("Download")}</a></Button>
                      : <Button size="sm" variant="outline" disabled title={tr("No video file exists yet")}><Download /> {tr("Download")}</Button>}
                    <Button size="sm" variant="ghost" onClick={() => setToDelete(p)} aria-label={tr("Delete {title}", { title: p.title })}><Trash2 /></Button>
                  </div>
                </div>
              </Card>
            </li>
          );
        })}
      </ul>
      <ConfirmDialog
        open={toDelete !== null} busy={busy === toDelete?.id} title={tr("Delete this video project?")}
        description={<>{tr("“{x}” and its generation history will be permanently removed.", { x: toDelete?.title })}</>}
        onCancel={() => setToDelete(null)}
        onConfirm={() => toDelete && void run(toDelete.id, () => videoRepository.remove(ownerId, toDelete.id)).then(() => setToDelete(null))}
      />
    </>
  );
}