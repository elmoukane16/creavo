/** Shared IndexedDB access for the browser-local MVP repositories. */
// Kept under the old brand name on purpose: renaming it would hide data already saved in users' browsers.
export const DB_NAME = "creavo";
export const DB_VERSION = 4; // v4 adds video_projects (Product Video Studio)
export type StoreName = "products" | "assets" | "ugc_projects" | "ugc_scripts" | "video_jobs" | "video_projects";

/** store -> indexes created on upgrade. */
const SCHEMA: Record<StoreName, string[]> = {
  products: [],
  assets: ["productId", "projectId"],
  ugc_projects: ["productId"],
  ugc_scripts: ["productId"],
  video_jobs: ["projectId", "productId"],
  video_projects: ["productId"],
};

export function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") return reject(new Error("Local storage is not available in this browser."));
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      const tx = req.transaction!;
      for (const [name, indexes] of Object.entries(SCHEMA)) {
        const store = db.objectStoreNames.contains(name) ? tx.objectStore(name) : db.createObjectStore(name, { keyPath: "id" });
        for (const idx of indexes) if (!store.indexNames.contains(idx)) store.createIndex(idx, idx);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("Could not open local storage."));
  });
}

/** Runs one request in its own transaction on a single store. */
export async function runOn<T>(store: StoreName, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb();
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(store, mode);
    const req = fn(tx.objectStore(store));
    tx.oncomplete = () => { db.close(); resolve(req.result); };
    tx.onerror = () => { db.close(); reject(tx.error ?? new Error("Local storage error.")); };
    tx.onabort = () => { db.close(); reject(tx.error ?? new Error("Local storage is full or unavailable.")); };
  });
}

/** Deletes every record in `stores` whose `index` equals `value`, inside the given open transaction. */
export function deleteByIndex(tx: IDBTransaction, stores: StoreName[], index: string, value: string) {
  for (const name of stores) {
    const store = tx.objectStore(name);
    const keys = store.index(index).getAllKeys(IDBKeyRange.only(value));
    keys.onsuccess = () => keys.result.forEach((k) => store.delete(k));
  }
}

/** Minimal typed CRUD over one object store. */
export class LocalStore<T extends { id: string }> {
  constructor(private readonly store: StoreName) {}
  list() { return runOn<T[]>(this.store, "readonly", (s) => s.getAll()); }
  async get(id: string) { return (await runOn<T | undefined>(this.store, "readonly", (s) => s.get(id))) ?? null; }
  listBy(index: string, value: string) { return runOn<T[]>(this.store, "readonly", (s) => s.index(index).getAll(IDBKeyRange.only(value))); }
  async put(item: T) { await runOn(this.store, "readwrite", (s) => s.put(item)); return item; }
  async remove(id: string) { await runOn(this.store, "readwrite", (s) => s.delete(id)); }
}