"use client";

import * as React from "react";
import type { GeneratedAsset } from "@/lib/assets/types";
import { ugcRepository } from "./index";
import { refreshJob } from "./service";
import type { UgcProject, VideoGenerationJob } from "./types";

export function useUgcLibrary(ownerId: string) {
  const [projects, setProjects] = React.useState<UgcProject[] | null>(null);
  const [jobs, setJobs] = React.useState<VideoGenerationJob[]>([]);
  const [assets, setAssets] = React.useState<GeneratedAsset[]>([]);
  const [error, setError] = React.useState<string | null>(null);

  const refresh = React.useCallback(async () => {
    try {
      setError(null);
      const [p, j, a] = await Promise.all([ugcRepository.listProjects(ownerId), ugcRepository.listJobs(ownerId), ugcRepository.listAssets(ownerId)]);
      setProjects(p); setJobs(j); setAssets(a);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load your video library.");
    }
  }, [ownerId]);

  React.useEffect(() => { void refresh(); }, [refresh]);

  // Poll jobs a real provider has accepted. Never runs in dev mode (no externalId is ever set).
  React.useEffect(() => {
    const pending = jobs.filter((j) => j.externalId && (j.status === "queued" || j.status === "processing"));
    if (!pending.length || !projects) return;
    const t = setInterval(async () => {
      for (const job of pending) {
        const project = projects.find((p) => p.id === job.projectId);
        if (project) await refreshJob(job, project);
      }
      void refresh();
    }, 6000);
    return () => clearInterval(t);
  }, [jobs, projects, refresh]);

  return { projects, jobs, assets, error, loading: projects === null && !error, refresh };
}