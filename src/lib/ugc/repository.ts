import type { GeneratedAsset } from "@/lib/assets/types";
import type { UgcProject, UgcScript, VideoGenerationJob } from "./types";

/**
 * Persistence for UGC data. Every read takes ownerId so a user only ever sees their own rows
 * (mirrors the RLS policies in supabase/migrations/0002_ugc.sql). Swap the local implementation
 * for a Supabase one in ./index.ts when it is connected.
 */
export interface UgcRepository {
  listProjects(ownerId: string, productId?: string): Promise<UgcProject[]>;
  getProject(ownerId: string, id: string): Promise<UgcProject | null>;
  saveProject(project: UgcProject): Promise<UgcProject>;
  /** Removes the project plus its jobs and generated assets. */
  deleteProject(ownerId: string, id: string): Promise<void>;

  listScripts(ownerId: string, productId: string): Promise<UgcScript[]>;
  saveScript(script: UgcScript): Promise<UgcScript>;

  listJobs(ownerId: string, projectId?: string): Promise<VideoGenerationJob[]>;
  saveJob(job: VideoGenerationJob): Promise<VideoGenerationJob>;

  listAssets(ownerId: string): Promise<GeneratedAsset[]>;
}