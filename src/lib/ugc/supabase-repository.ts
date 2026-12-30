import { deleteByIndex, openDb } from "@/lib/db/local-db";
import { browserClient } from "@/lib/supabase/client";
import { fromRow, toRow } from "@/lib/supabase/rows";
import { LocalUgcRepository } from "./local-repository";
import type { UgcProject, UgcScript } from "./types";

/**
 * Removes a deleted project's generations: its saved assets, and the job records that stay in the
 * browser until a provider exists to write them server-side.
 */
export async function forgetLocalGenerations(projectId: string) {
  const { error } = await browserClient().from("generated_assets").delete().eq("project_id", projectId);
  if (error) throw new Error("Could not delete the project's generated files.");
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(["video_jobs", "assets"], "readwrite");
    deleteByIndex(tx, ["video_jobs", "assets"], "projectId", projectId);
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onerror = tx.onabort = () => { db.close(); reject(tx.error); };
  });
}

/** Row Level Security limits every query to the signed-in user; ownerId filters are a second guard. */
export class SupabaseUgcRepository extends LocalUgcRepository {
  async listProjects(ownerId: string, productId?: string) {
    let query = browserClient().from("ugc_projects").select("*").eq("owner_id", ownerId);
    if (productId) query = query.eq("product_id", productId);
    const { data, error } = await query.order("updated_at", { ascending: false });
    if (error) throw new Error("Could not load your UGC projects.");
    return data.map((row) => fromRow<UgcProject>(row));
  }

  async getProject(ownerId: string, id: string) {
    const { data, error } = await browserClient().from("ugc_projects").select("*").eq("owner_id", ownerId).eq("id", id).maybeSingle();
    if (error) throw new Error("Could not load the project.");
    return data ? fromRow<UgcProject>(data) : null;
  }

  async saveProject(project: UgcProject) {
    const { error } = await browserClient().from("ugc_projects").upsert({ ...toRow(project), script_id: project.scriptId || null });
    if (error) throw new Error("Could not save the project.");
    return project;
  }

  async deleteProject(ownerId: string, id: string) {
    const { error } = await browserClient().from("ugc_projects").delete().eq("owner_id", ownerId).eq("id", id);
    if (error) throw new Error("Could not delete the project.");
    await forgetLocalGenerations(id);
  }

  async listScripts(ownerId: string, productId: string) {
    const { data, error } = await browserClient().from("ugc_scripts").select("*").eq("owner_id", ownerId).eq("product_id", productId).order("version", { ascending: false });
    if (error) throw new Error("Could not load the saved scripts.");
    return data.map((row) => fromRow<UgcScript>(row));
  }

  async saveScript(script: UgcScript) {
    const { error } = await browserClient().from("ugc_scripts").upsert(toRow(script));
    if (error) throw new Error("Could not save the script.");
    return script;
  }
}
