import { deleteByIndex, LocalStore, openDb } from "@/lib/db/local-db";
import type { VideoProject } from "./types";

const store = new LocalStore<VideoProject>("video_projects");

/** Browser-local persistence, owner-scoped on every read. Swap for Supabase later. */
export const videoRepository = {
  async list(ownerId: string) {
    return (await store.list()).filter((p) => p.ownerId === ownerId).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  },
  save: (project: VideoProject) => store.put(project),
  /** Removes the project together with its jobs and generated files. */
  async remove(ownerId: string, id: string) {
    const project = await store.get(id);
    if (!project || project.ownerId !== ownerId) return;
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(["video_projects", "video_jobs", "assets"], "readwrite");
      tx.objectStore("video_projects").delete(id);
      deleteByIndex(tx, ["video_jobs", "assets"], "projectId", id);
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.onerror = tx.onabort = () => { db.close(); reject(tx.error ?? new Error("Could not delete the project.")); };
    });
  },
};