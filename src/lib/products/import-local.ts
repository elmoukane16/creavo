import { openDb, type StoreName } from "@/lib/db/local-db";
import { browserClient } from "@/lib/supabase/client";
import { LocalProductRepository } from "./local-repository";
import { SupabaseProductRepository } from "./supabase-repository";

const RELATED: StoreName[] = ["assets", "ugc_projects", "ugc_scripts", "video_jobs", "video_projects"];
const DONE_KEY = "storavid.copied-products";

const copied = (): Record<string, string> => JSON.parse(localStorage.getItem(DONE_KEY) ?? "{}");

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
    localStorage.setItem(DONE_KEY, JSON.stringify({ ...copied(), [product.id]: id }));
    count++;
  }
  return count;
}
