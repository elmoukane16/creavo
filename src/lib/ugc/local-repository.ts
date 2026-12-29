import { deleteByIndex, LocalStore, openDb } from "@/lib/db/local-db";
import { assetRepository } from "@/lib/assets";
import type { GeneratedAsset } from "@/lib/assets/types";
import type { UgcRepository } from "./repository";
import type { UgcProject, UgcScript, VideoGenerationJob } from "./types";

const projects = new LocalStore<UgcProject>("ugc_projects");
const scripts = new LocalStore<UgcScript>("ugc_scripts");
const jobs = new LocalStore<VideoGenerationJob>("video_jobs");

const byNewest = <T extends { createdAt: string }>(a: T, b: T) => b.createdAt.localeCompare(a.createdAt);

export class LocalUgcRepository implements UgcRepository {
  async listProjects(ownerId: string, productId?: string) {
    const rows = productId ? await projects.listBy("productId", productId) : await projects.list();
    return rows.filter((p) => p.ownerId === ownerId).sort(byNewest);
  }
  async getProject(ownerId: string, id: string) {
    const p = await projects.get(id);
    return p && p.ownerId === ownerId ? p : null;
  }
  saveProject(project: UgcProject) { return projects.put(project); }

  async deleteProject(ownerId: string, id: string) {
    if (!(await this.getProject(ownerId, id))) return;
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(["ugc_projects", "video_jobs", "assets"], "readwrite");
      tx.objectStore("ugc_projects").delete(id);
      deleteByIndex(tx, ["video_jobs", "assets"], "projectId", id);
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.onerror = tx.onabort = () => { db.close(); reject(tx.error ?? new Error("Could not delete the project.")); };
    });
  }

  async listScripts(ownerId: string, productId: string) {
    return (await scripts.listBy("productId", productId)).filter((s) => s.ownerId === ownerId).sort((a, b) => b.version - a.version);
  }
  saveScript(script: UgcScript) { return scripts.put(script); }

  async listJobs(ownerId: string, projectId?: string) {
    const rows = projectId ? await jobs.listBy("projectId", projectId) : await jobs.list();
    return rows.filter((j) => j.ownerId === ownerId).sort(byNewest);
  }
  saveJob(job: VideoGenerationJob) { return jobs.put(job); }

  async listAssets(_ownerId: string): Promise<GeneratedAsset[]> {
    return (await assetRepository.list()).filter((a) => a.kind === "video" && a.projectId);
  }
}