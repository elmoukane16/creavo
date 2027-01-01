"use client";

import * as React from "react";
import { AlertTriangle, Clapperboard, Download, Eye, Film, Loader2, RefreshCw, RotateCcw, Trash2, Pencil } from "lucide-react";
import { useT } from "@/lib/i18n/use-t";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog } from "@/components/ui/dialog";
import { Select } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shared/empty-state";
import { StatusBadge } from "@/components/shared/status-badge";
import { useUser } from "@/components/providers/user-provider";
import { useProducts } from "@/lib/products/use-products";
import { ugcRepository } from "@/lib/ugc";
import { languages, videoTypes } from "@/lib/ugc/options";
import { retryJob, startJob } from "@/lib/ugc/service";
import { useUgcLibrary } from "@/lib/ugc/use-ugc";
import type { UgcProject, VideoGenerationJob } from "@/lib/ugc/types";
import type { GeneratedAsset } from "@/lib/assets/types";
import { formatDate } from "@/lib/utils";
import { LibraryFilters } from "./library-filters";

function statusLabel(project: UgcProject, job?: VideoGenerationJob) {
  if (!job) return project.status === "draft" ? "Draft" : project.status === "completed" ? "Completed" : project.status === "failed" ? "Not generated" : "Pending";
  if (job.status === "failed") return job.errorCode === "provider_not_configured" ? "Not generated" : "Failed";
  return job.status === "completed" ? "Completed" : job.status === "processing" ? "Processing" : "Pending";
}

export function VideoLibrary({ onCreate, onOpen }: { onCreate: () => void; onOpen: (p: UgcProject) => void }) {
  const tr = useT();
  const user = useUser();
  const { projects, jobs, assets, error, loading, refresh } = useUgcLibrary(user.id);
  const { products } = useProducts();
  const [productId, setProductId] = React.useState("all");
  const [search, setSearch] = React.useState("");
  const [status, setStatus] = React.useState("all");
  const [preview, setPreview] = React.useState<{ project: UgcProject; asset?: GeneratedAsset } | null>(null);
  const [toDelete, setToDelete] = React.useState<UgcProject | null>(null);
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [message, setMessage] = React.useState<string | null>(null);

  if (error) {
    return <Card><EmptyState icon={AlertTriangle} title={tr("Could not load your video library")} description={tr(error)}><Button variant="outline" onClick={() => void refresh()}><RefreshCw /> {tr("Try again")}</Button></EmptyState></Card>;
  }
  if (loading) return <div role="status" aria-label={tr("Loading library")} className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-64" />)}</div>;

  const all = projects ?? [];
  if (all.length === 0) {
    return (
      <Card>
        <EmptyState icon={Film} title={tr("No videos yet")} description={tr("Projects you create in the studio are saved here with their status, so you can preview, download, retry or delete them.")}>
          <Button variant="accent" onClick={onCreate}><Clapperboard /> {tr("Create your first video")}</Button>
        </EmptyState>
      </Card>
    );
  }

  const latestJob = (id: string) => jobs.find((j) => j.projectId === id);
  const rows = all.filter((p) => (productId === "all" || p.productId === productId)
    && p.title.toLowerCase().includes(search.trim().toLowerCase())
    && (status === "all" || statusLabel(p, latestJob(p.id)) === status));
  const assetFor = (id: string) => assets.find((a) => a.projectId === id && a.url);
  const productName = (id: string) => products?.find((p) => p.id === id)?.name ?? "Deleted product";

  async function rerun(p: UgcProject) {
    const product = products?.find((x) => x.id === p.productId);
    if (!product) return;
    setBusyId(p.id); setMessage(null);
    try {
      const job = latestJob(p.id);
      const next = job && job.status === "failed" ? await retryJob(job, p, product) : await startJob(p, product);
      setMessage(next.status === "failed" ? (next.error ?? "The job failed.") : "Job submitted.");
      await refresh();
    } finally { setBusyId(null); }
  }

  async function remove() {
    if (!toDelete) return;
    setBusyId(toDelete.id);
    try { await ugcRepository.deleteProject(user.id, toDelete.id); setToDelete(null); await refresh(); } finally { setBusyId(null); }
  }

  return (
    <>
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted">{rows.length === 1 ? tr("1 project") : tr("{n} projects", { n: rows.length })}</p>
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
        <LibraryFilters search={search} onSearch={setSearch} status={status} onStatus={setStatus} />
        <Select aria-label={tr("Filter by product")} value={productId} onChange={(e) => setProductId(e.target.value)} className="sm:w-64">
          <option value="all">{tr("All products")}</option>
          {(products ?? []).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </Select>
        </div>
      </div>
      {message && <p role="status" className="mb-4 rounded-field bg-cream/60 p-3 text-sm">{tr(message)}</p>}

      {rows.length === 0 ? (
        <Card><EmptyState icon={Film} title={tr("No matching projects")} description={tr("Change the search or filters, or create a new video.")} /></Card>
      ) : (
        <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {rows.map((p) => {
            const job = latestJob(p.id); const asset = assetFor(p.id); const busy = busyId === p.id;
            const label = statusLabel(p, job);
            return (
              <li key={p.id}>
                <Card className="flex h-full flex-col overflow-hidden">
                  <div className="relative grid aspect-video place-items-center bg-cream">
                    {asset?.thumbnailUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={asset.thumbnailUrl} alt="" className="size-full object-cover" />
                    ) : <Film className="size-8 text-ink/30" strokeWidth={1.5} />}
                    <div className="absolute right-2.5 top-2.5"><StatusBadge status={label} /></div>
                  </div>
                  <div className="flex flex-1 flex-col p-4">
                    <p className="truncate text-sm font-semibold">{p.title}</p>
                    <p className="mt-0.5 truncate text-xs text-muted">{productName(p.productId)}</p>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      <Badge tone="outline">{tr(videoTypes.find((t) => t.id === p.videoType)?.label)}</Badge>
                      <Badge tone="outline">{tr(languages.find((l) => l.code === p.language)?.label)}</Badge>
                      <Badge tone="outline">{p.durationSec}s · {p.aspectRatio}</Badge>
                    </div>
                    <p className="mt-3 text-xs text-muted">{tr("Created {x}", { x: formatDate(p.createdAt) })}</p>
                    {job?.status === "failed" && job.error && <p role="alert" className="mt-2 text-xs text-danger">{tr(job.error)}</p>}
                    <div className="mt-auto flex flex-wrap gap-2 pt-4">
                      <Button size="sm" variant="outline" onClick={() => setPreview({ project: p, asset })}><Eye /> {tr("Preview")}</Button>
                      <Button size="sm" variant="outline" onClick={() => onOpen(p)} disabled={!products?.some((x) => x.id === p.productId)}><Pencil /> {tr("Edit")}</Button>
                      {asset?.url ? (
                        <Button size="sm" variant="outline" asChild><a href={asset.url} download target="_blank" rel="noreferrer"><Download /> {tr("Download")}</a></Button>
                      ) : (
                        <Button size="sm" variant="outline" disabled title={tr("No video file exists yet")}><Download /> {tr("Download")}</Button>
                      )}
                      <Button size="sm" variant="outline" onClick={() => void rerun(p)} disabled={busy || !products?.some((x) => x.id === p.productId)}>
                        {busy ? <Loader2 className="animate-spin" /> : <RotateCcw />}{job?.status === "failed" ? tr("Retry") : tr("Regenerate")}
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setToDelete(p)} aria-label={tr("Delete {title}", { title: p.title })}><Trash2 /></Button>
                    </div>
                  </div>
                </Card>
              </li>
            );
          })}
        </ul>
      )}

      <Dialog open={preview !== null} title={preview?.project.title ?? tr("Preview")} onClose={() => setPreview(null)}>
        {preview?.asset?.url ? (
          <video src={preview.asset.url} controls className="w-full rounded-field bg-black" />
        ) : (
          <div className="rounded-field bg-cream/60 p-5 text-sm">
            <p className="font-medium">{tr("No video file exists for this project.")}</p>
            <p className="mt-1 text-muted">{preview && latestJob(preview.project.id)?.error ? latestJob(preview.project.id)?.error : tr("Generate the video to see it here.")}</p>
          </div>
        )}
        {preview && (
          <div className="mt-4">
            <p className="mb-2 text-sm font-medium">{tr("Generation history")}</p>
            <ul className="divide-y divide-line rounded-field border border-line text-sm">
              {jobs.filter((j) => j.projectId === preview.project.id).map((j) => (
                <li key={j.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
                  <span className="flex items-center gap-2"><StatusBadge status={statusLabel(preview.project, j)} /><span className="text-xs text-muted">{j.attempts === 1 ? tr("1 attempt") : tr("{n} attempts", { n: j.attempts })}</span></span>
                  <span className="text-xs text-muted">{tr("Updated {x}", { x: formatDate(j.updatedAt) })}</span>
                  {j.error && <span className="w-full text-xs text-ink">{tr(j.error)}</span>}
                </li>
              ))}
              {jobs.every((j) => j.projectId !== preview.project.id) && <li className="px-4 py-2.5 text-xs text-muted">{tr("No generation has been attempted yet.")}</li>}
            </ul>
          </div>
        )}
        {preview && (
          <details className="mt-4 rounded-field border border-line">
            <summary className="cursor-pointer px-4 py-2.5 text-sm font-medium">{tr("Script used")}</summary>
            <p className="whitespace-pre-wrap border-t border-line px-4 py-3 text-sm text-muted">{preview.project.scriptText}</p>
          </details>
        )}
      </Dialog>

      <ConfirmDialog
        open={toDelete !== null} busy={busyId === toDelete?.id} title={tr("Delete this video project?")}
        description={<>{tr("“{x}”, its generation jobs and any generated video will be permanently removed. Saved script versions are kept.", { x: toDelete?.title })}</>}
        onConfirm={remove} onCancel={() => setToDelete(null)}
      />
    </>
  );
}