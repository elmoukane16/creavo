import { LocalStore, openDb, type StoreName } from "@/lib/db/local-db";
import { toRow } from "@/lib/supabase/rows";
import type { UgcProject } from "@/lib/ugc/types";
import type { VideoProject } from "@/lib/video/types";
import { browserClient } from "@/lib/supabase/client";
import { LocalProductRepository } from "./local-repository";
import { SupabaseProductRepository } from "./supabase-repository";

const RELATED: StoreName[] = ["assets", "ugc_projects", "ugc_scripts", "video_jobs", "video_projects"];
const DONE_KEY = "storavid.copied-products";
const DONE_PROJECTS_KEY = "storavid.copied-projects";

const copied = (key = DONE_KEY): Record<string, string> => JSON.parse(localStorage.getItem(key) ?? "{}");
const remember = (key: string, from: string, to: string) => localStorage.setItem(key, JSON.stringify({ ...copied(key), [from]: to }));

const PROJECT_STORES = [["ugc_projects", "ugc_projects"], ["video_projects", "video_projects"]] as const;

/** Browser-only projects whose product is already in the account. */
export async function pendingLocalProjects() {
  const products = new Set(Object.values(copied()));
  const done = copied(DONE_PROJECTS_KEY);
  const uploaded = new Set(Object.values(done));
  const found = [];
  for (const [store, table] of PROJECT_STORES) {
    for (const project of await new LocalStore<UgcProject | VideoProject>(store).list()) {
      if (products.has(project.productId) && !done[project.id] && !uploaded.has(project.id)) found.push({ table, project });
    }
  }
  return found;
}

/** Copies browser projects into the account. The originals stay; running it again adds no duplicates. */
export async function copyLocalProjects(ownerId: string) {
  let count = 0;
  for (const { table, project } of await pendingLocalProjects()) {
    const db = browserClient();
    const { data: product } = await db.from("products").select("id").eq("id", project.productId).maybeSingle();
    if (!product) continue; // Deleted from the account since it was copied.
    // Derived once and remembered before the upload, so a retry writes the same row.
    const key = `${DONE_PROJECTS_KEY}.ids`;
    const id = copied(key)[project.id] ?? crypto.randomUUID();
    remember(key, project.id, id);
    const record = { ...project, id, ownerId };
    const row = "scriptId" in record ? { ...toRow(record), script_id: null } : toRow(record);
    const { error } = await db.from(table).upsert(row);
    if (error) throw new Error("Could not copy your projects. Your browser originals are unchanged.");
    remember(DONE_PROJECTS_KEY, project.id, id);
    count++;
  }
  return count;
}

/** Products made in this browser that have not been copied to the account. Sample products are skipped. */
export async function pendingLocalProducts() {
  const done = copied();
  return (await new LocalProductRepository().list()).filter((p) => !p.isDemo && !done[p.id]);
}

/** Hands studio work made for the browser copy over to the account's copy of the product. */
async function relink(oldId: string, newId: string, ownerId: string) {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(RELATED, "readwrite");
    for (const name of RELATED) {
      const request = tx.objectStore(name).openCursor();
      request.onsuccess = () => {
        const cursor = request.result;
        if (!cursor) return;
        if (cursor.value.productId === oldId) cursor.update({ ...cursor.value, productId: newId, ownerId });
        cursor.continue();
      };
    }
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onerror = tx.onabort = () => { db.close(); reject(tx.error); };
  });
}

/** Copies, never moves: the browser originals stay where they are. Running it again adds no duplicates. */
export async function copyLocalProducts(ownerId: string) {
  const target = new SupabaseProductRepository();
  let count = 0;
  for (const product of await pendingLocalProducts()) {
    const { data } = await browserClient().from("products").select("id").eq("local_id", product.id).maybeSingle();
    const id = (data?.id as string | undefined) ?? (await target.create(product, ownerId, { localId: product.id })).id;
    await relink(product.id, id, ownerId);
    remember(DONE_KEY, product.id, id);
    count++;
  }
  return count;
}
