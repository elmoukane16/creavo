import { assetRepository } from "@/lib/assets";
import { buildProductBrief } from "@/lib/ai/product-brief";
import type { Product } from "@/lib/products/types";
import { ugcRepository } from "./index";
import type { ProviderJobStatus, ScriptRequest, UgcProductBrief, VideoJobRequest } from "./provider";
import { SCRIPT_RULES } from "./provider";
import type { ProviderCapabilities, ProjectStatus, ScriptSections, UgcProject, UgcScript, VideoGenerationJob } from "./types";

export class ProviderNotConfiguredError extends Error {
  constructor() { super("No provider is connected yet."); this.name = "ProviderNotConfiguredError"; }
}

const id = (prefix: string) => `${prefix}_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
export const newId = id;

export function briefFor(product: Product): UgcProductBrief {
  const b = buildProductBrief(product);
  return { name: b.name, description: b.description, category: b.category, features: b.features, benefits: b.benefits, market: b.market };
}

export async function getCapabilities(): Promise<ProviderCapabilities> {
  try {
    const res = await fetch("/api/ugc/capabilities", { cache: "no-store" });
    if (res.ok) return (await res.json()) as ProviderCapabilities;
  } catch { /* fall through */ }
  return { configured: false, pricing: null };
}

/** Asks the script provider for alternative scripts. Throws ProviderNotConfiguredError in dev mode. */
export async function generateScripts(req: Omit<ScriptRequest, "rules" | "alternatives">, alternatives = 3): Promise<ScriptSections[]> {
  const res = await fetch("/api/ugc/script", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...req, rules: SCRIPT_RULES, alternatives }),
  });
  if (res.status === 501) throw new ProviderNotConfiguredError();
  if (!res.ok) throw new Error(((await res.json().catch(() => null)) as { message?: string } | null)?.message ?? "Script generation failed. Please try again.");
  return ((await res.json()) as { alternatives: ScriptSections[] }).alternatives;
}

const statusOf = (s: VideoGenerationJob["status"]): ProjectStatus => s;

/** Sends a job to the server. Never fakes success: without a provider the job is recorded as failed. */
async function dispatch(job: VideoGenerationJob, request: VideoJobRequest): Promise<VideoGenerationJob> {
  const next: VideoGenerationJob = { ...job, attempts: job.attempts + 1, updatedAt: new Date().toISOString() };
  try {
    const res = await fetch("/api/ugc/jobs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(request) });
    if (res.status === 501) {
      Object.assign(next, { status: "failed", errorCode: "provider_not_configured", error: "No video provider is connected, so no video was generated." });
    } else if (!res.ok) {
      const body = (await res.json().catch(() => null)) as { message?: string } | null;
      Object.assign(next, { status: "failed", errorCode: "request_failed", error: body?.message ?? "The video provider could not accept this job. You can retry." });
    } else {
      const data = (await res.json()) as { provider: string; externalId: string; status: "queued" | "processing" };
      Object.assign(next, { provider: data.provider, externalId: data.externalId, status: data.status, errorCode: null, error: null });
    }
  } catch {
    Object.assign(next, { status: "failed", errorCode: "network", error: "Network error while contacting the server. You can retry." });
  }
  await ugcRepository.saveJob(next);
  return next;
}

async function setProjectStatus(ownerId: string, projectId: string, status: ProjectStatus) {
  const project = await ugcRepository.getProject(ownerId, projectId);
  if (project) await ugcRepository.saveProject({ ...project, status, updatedAt: new Date().toISOString() });
}

export function requestFor(project: UgcProject, product: Product): VideoJobRequest {
  return {
    projectId: project.id, product: briefFor(product), imageUrls: [], creatorId: project.creatorId,
    voice: { id: project.voiceId, speed: project.voiceSpeed, tone: project.voiceTone, accent: project.voiceAccent },
    language: project.language, videoType: project.videoType, script: project.scriptText, aspectRatio: project.aspectRatio,
    durationSec: project.durationSec, subtitles: project.subtitles, background: project.background,
  };
}

/** Creates a job for a saved project and dispatches it. Used for first run, retry and regenerate. */
export async function startJob(project: UgcProject, product: Product): Promise<VideoGenerationJob> {
  const now = new Date().toISOString();
  const job: VideoGenerationJob = {
    id: id("job"), ownerId: project.ownerId, projectId: project.id, productId: project.productId, provider: "", externalId: null,
    status: "queued", errorCode: null, error: null, attempts: 0, assetId: null, createdAt: now, updatedAt: now,
  };
  const sent = await dispatch(job, requestFor(project, product));
  await setProjectStatus(project.ownerId, project.id, statusOf(sent.status));
  return sent;
}

export async function retryJob(job: VideoGenerationJob, project: UgcProject, product: Product): Promise<VideoGenerationJob> {
  const sent = await dispatch({ ...job, status: "queued", externalId: null }, requestFor(project, product));
  await setProjectStatus(project.ownerId, project.id, statusOf(sent.status));
  return sent;
}

/** Polls the provider for a job that was accepted. On completion stores the asset for the product. */
export async function refreshJob(job: VideoGenerationJob, project: UgcProject): Promise<VideoGenerationJob> {
  if (!job.externalId || (job.status !== "queued" && job.status !== "processing")) return job;
  let state: ProviderJobStatus;
  try {
    const res = await fetch(`/api/ugc/jobs/${encodeURIComponent(job.externalId)}`, { cache: "no-store" });
    if (!res.ok) return job;
    state = (await res.json()) as ProviderJobStatus;
  } catch { return job; }

  const next: VideoGenerationJob = { ...job, status: state.status, error: state.error ?? null, updatedAt: new Date().toISOString() };
  if (state.status === "completed" && state.videoUrl) {
    const asset = await assetRepository.add({
      productId: project.productId, projectId: project.id, kind: "video", source: "ugc-video", title: project.title,
      status: "completed", url: state.videoUrl, thumbnailUrl: state.thumbnailUrl, durationSec: project.durationSec, language: project.language,
    });
    next.assetId = asset.id;
  }
  await ugcRepository.saveJob(next);
  await setProjectStatus(project.ownerId, project.id, statusOf(next.status));
  return next;
}
/** Saves a new immutable script version for a product and returns it. */
export async function saveScriptVersion(input: Pick<UgcScript, "ownerId" | "productId" | "language" | "videoType" | "sections" | "source">): Promise<UgcScript> {
  const existing = await ugcRepository.listScripts(input.ownerId, input.productId);
  const script: UgcScript = { ...input, id: crypto.randomUUID(), version: (existing[0]?.version ?? 0) + 1, createdAt: new Date().toISOString() };
  return ugcRepository.saveScript(script);
}