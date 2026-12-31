import { browserClient } from "@/lib/supabase/client";
import type { AssetRepository } from "./repository";
import type { AssetInput, GeneratedAsset } from "./types";

interface Row {
  id: string; product_id: string; project_id: string | null; kind: GeneratedAsset["kind"]; source: string; title: string;
  status: GeneratedAsset["status"]; external_url: string | null; body: string | null; thumbnail_path: string | null;
  duration_sec: number | null; language: string | null; credits_used: number | null; created_at: string;
}

const toAsset = (r: Row): GeneratedAsset => ({
  id: r.id, productId: r.product_id, projectId: r.project_id ?? undefined, kind: r.kind, source: r.source, title: r.title,
  status: r.status, url: r.external_url ?? undefined, text: r.body ?? undefined, thumbnailUrl: r.thumbnail_path ?? undefined,
  durationSec: r.duration_sec ?? undefined, language: r.language ?? undefined, creditsUsed: r.credits_used ?? undefined,
  createdAt: r.created_at,
});

/** Generated work saved to the signed-in account. Row Level Security limits every query to it. */
export class SupabaseAssetRepository implements AssetRepository {
  async list() {
    const { data, error } = await browserClient().from("generated_assets").select("*").order("created_at", { ascending: false });
    if (error) throw new Error("Could not load your generated work.");
    return (data as Row[]).map(toAsset);
  }

  async listByProduct(productId: string) {
    const { data, error } = await browserClient().from("generated_assets").select("*").eq("product_id", productId).order("created_at", { ascending: false });
    if (error) throw new Error("Could not load your generated work.");
    return (data as Row[]).map(toAsset);
  }

  async add(input: AssetInput, id: string = crypto.randomUUID()) {
    const { data, error } = await browserClient().from("generated_assets").upsert({
      id, product_id: input.productId, project_id: input.projectId ?? null, kind: input.kind, source: input.source, title: input.title,
      status: input.status, external_url: input.url ?? null, body: input.text ?? null, thumbnail_path: input.thumbnailUrl ?? null,
      duration_sec: input.durationSec ?? null, language: input.language ?? null, credits_used: input.creditsUsed ?? null,
    }).select("*").single();
    if (error) throw new Error("Could not save the generated work.");
    return toAsset(data as Row);
  }

  async remove(id: string) {
    const { error } = await browserClient().from("generated_assets").delete().eq("id", id);
    if (error) throw new Error("Could not delete it.");
  }
}
