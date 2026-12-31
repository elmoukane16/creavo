import { runOn } from "@/lib/db/local-db";
import type { AssetRepository } from "./repository";
import type { AssetInput, GeneratedAsset } from "./types";

export class LocalAssetRepository implements AssetRepository {
  async list() {
    const all = await runOn<GeneratedAsset[]>("assets", "readonly", (s) => s.getAll());
    return all.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async listByProduct(productId: string) {
    const all = await runOn<GeneratedAsset[]>("assets", "readonly", (s) => s.index("productId").getAll(IDBKeyRange.only(productId)));
    return all.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async add(input: AssetInput, id = `ast_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`) {
    const asset: GeneratedAsset = { ...input, id, createdAt: new Date().toISOString() };
    await runOn("assets", "readwrite", (s) => s.put(asset));
    return asset;
  }

  async remove(id: string) {
    await runOn("assets", "readwrite", (s) => s.delete(id));
  }
}