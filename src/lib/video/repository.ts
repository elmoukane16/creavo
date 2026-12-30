import { deleteByIndex, LocalStore, openDb } from "@/lib/db/local-db";
import { supabaseEnabled } from "@/lib/supabase/env";
import { browserClient } from "@/lib/supabase/client";
import { fromRow, toRow } from "@/lib/supabase/rows";
import { forgetLocalGenerations } from "@/lib/ugc/supabase-repository";
import type { VideoProject } from "./types";

const store = new LocalStore<VideoProject>("video_projects");

/** Browser-only demo, used when Supabase is not configured. */
const localRepository = {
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
const cloudRepository: typeof localRepository = {
  async list(ownerId) {
    const { data, error } = await browserClient().from("video_projects").select("*").eq("owner_id", ownerId).order("updated_at", { ascending: false });
    if (error) throw new Error("Could not load your video projects.");
    return data.map((row) => fromRow<VideoProject>(row));
  },
  async save(project) {
    const { error } = await browserClient().from("video_projects").upsert(toRow(project));
    if (error) throw new Error("Could not save the project.");
    return project;
  },
  async remove(ownerId, id) {
    const { error } = await browserClient().from("video_projects").delete().eq("owner_id", ownerId).eq("id", id);
    if (error) throw new Error("Could not delete the project.");
    await forgetLocalGenerations(id);
  },
};

export const videoRepository = supabaseEnabled ? cloudRepository : localRepository;
