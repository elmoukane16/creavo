import { assetRepository } from "@/lib/assets";
import type { Product } from "@/lib/products/types";
import { ugcRepository } from "@/lib/ugc";
import type { ProviderJobStatus } from "@/lib/ugc/provider";
import { briefFor, newId } from "@/lib/ugc/service";
import type { VideoGenerationJob } from "@/lib/ugc/types";
import type { ProductVideoRequest } from "./provider";
import { videoRepository } from "./repository";
import type { VideoProject } from "./types";

function requestFor(p: VideoProject, product: Product): ProductVideoRequest {
  return {
    projectId: p.id, product: briefFor(product), imageUrls: [], scenes: p.scenes, notes: p.notes, concept: p.concept,
    aspectRatio: p.aspectRatio, durationSec: p.durationSec, visualStyle: p.visualStyle, motion: p.motion, music: p.music, captions: p.captions,
  };
}

/** Creates (or retries) a job. Without a provider it is recorded as failed, never as success. */
export async function submitVideo(project: VideoProject, product: Product, previous?: VideoGenerationJob): Promise<VideoGenerationJob> {
  const now = new Date().toISOString();
  const job: VideoGenerationJob = previous?.status === "failed"
    ? { ...previous, status: "queued", externalId: null, attempts: previous.attempts + 1, updatedAt: now }
    : { id: newId("job"), ownerId: project.ownerId, projectId: project.id, productId: project.productId, provider: "", externalId: null,
        status: "queued", errorCode: null, error: null, attempts: 1, assetId: null, createdAt: now, updatedAt: now };
  try {
    const res = await fetch("/api/video/jobs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(requestFor(project, product)) });
    if (res.status === 501) Object.assign(job, { status: "failed", errorCode: "provider_not_configured", error: "No video provider is connected, so no video was generated." });
    else if (!res.ok) {
      const body = (await res.json().catch(() => null)) as { message?: string } | null;
      Object.assign(job, { status: "failed", errorCode: "request_failed", error: body?.message ?? "The video provider could not accept this job. You can retry." });
    }
    else {
      const data = (await res.json()) as { provider: string; externalId: string; status: "queued" | "processing" };
      Object.assign(job, { provider: data.provider, externalId: data.externalId, status: data.status, errorCode: null, error: null });
    }
  } catch {
    Object.assign(job, { status: "failed", errorCode: "network", error: "Network error while contacting the server. You can retry." });
  }
  await ugcRepository.saveJob(job);
  await videoRepository.save({ ...project, status: job.status, updatedAt: now });
  return job;
}

/** Polls an accepted job and stores the finished file for the product. */
export async function refreshVideoJob(job: VideoGenerationJob, project: VideoProject) {
  if (!job.externalId || (job.status !== "queued" && job.status !== "processing")) return;
  let state: ProviderJobStatus;
  try {
    const res = await fetch(`/api/video/jobs/${encodeURIComponent(job.externalId)}`, { cache: "no-store" });
    if (!res.ok) return;
    state = (await res.json()) as ProviderJobStatus;
  } catch { return; }
  const next: VideoGenerationJob = { ...job, status: state.status, error: state.error ?? null, updatedAt: new Date().toISOString() };
  if (state.status === "completed" && state.videoUrl) {
    const asset = await assetRepository.add({
      productId: project.productId, projectId: project.id, kind: "video", source: "product-video", title: project.title,
      status: "completed", url: state.videoUrl, thumbnailUrl: state.thumbnailUrl, durationSec: project.durationSec,
    });
    next.assetId = asset.id;
  }
  await ugcRepository.saveJob(next);
  await videoRepository.save({ ...project, status: next.status, updatedAt: next.updatedAt });
}