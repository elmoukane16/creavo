import type { Product, ProductInput } from "./types";
import type { ProductRepository } from "./repository";
import { uniqueSlug } from "./slug";
import { demoProducts } from "@/lib/data/demo-products";

import { deleteByIndex, openDb, runOn, type StoreName } from "@/lib/db/local-db";

const run = <T,>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>) => runOn("products", mode, fn);
function newId() {
  return `prd_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
}

/** Browser-only MVP persistence (IndexedDB). Data stays on this device. */
export class LocalProductRepository implements ProductRepository {
  readonly mode = "local" as const;

  async list() {
    const all = await run<Product[]>("readonly", (s) => s.getAll());
    return all.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  async get(id: string) {
    return (await run<Product | undefined>("readonly", (s) => s.get(id))) ?? null;
  }

  async create(input: ProductInput, ownerId: string) {
    const existing = await this.list();
    const now = new Date().toISOString();
    const product: Product = {
      ...input,
      id: newId(),
      ownerId,
      slug: uniqueSlug(input.name, new Set(existing.map((p) => p.slug))),
      isDemo: false,
      createdAt: now,
      updatedAt: now,
    };
    await run("readwrite", (s) => s.add(product));
    return product;
  }

  async update(id: string, input: ProductInput) {
    const current = await this.get(id);
    if (!current) throw new Error("Product not found.");
    const others = (await this.list()).filter((p) => p.id !== id);
    const product: Product = {
      ...current,
      ...input,
      slug: input.name === current.name ? current.slug : uniqueSlug(input.name, new Set(others.map((p) => p.slug))),
      updatedAt: new Date().toISOString(),
    };
    await run("readwrite", (s) => s.put(product));
    return product;
  }

  /** Deletes the product and, in the same transaction, everything generated for it. */
  async remove(id: string) {
    const db = await openDb();
    const related: StoreName[] = ["assets", "ugc_projects", "ugc_scripts", "video_jobs", "video_projects"];
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(["products", ...related], "readwrite");
      tx.objectStore("products").delete(id);
      deleteByIndex(tx, related, "productId", id);
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.onerror = tx.onabort = () => { db.close(); reject(tx.error ?? new Error("Could not delete the product.")); };
    });
  }
  async seedDemo(ownerId: string) {
    const existing = await this.list();
    const taken = new Set(existing.map((p) => p.slug));
    const now = Date.now();
    for (const [i, d] of demoProducts.entries()) {
      const ts = new Date(now - i * 3600_000).toISOString();
      const product: Product = { ...d, id: newId(), ownerId, slug: uniqueSlug(d.name, taken), isDemo: true, createdAt: ts, updatedAt: ts };
      taken.add(product.slug);
      await run("readwrite", (s) => s.add(product));
    }
  }
}