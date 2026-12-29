import type { UgcProductBrief, ProviderJobStatus } from "@/lib/ugc/provider";
import type { Scene, VideoSettingsValues } from "./types";

export interface ProductVideoRequest extends VideoSettingsValues {
  projectId: string;
  product: UgcProductBrief;
  /** Signed storage URLs of the chosen images. Empty while images live only in the browser. */
  imageUrls: string[];
  scenes: Scene[];
  notes: string;
}

/** Vendor adapter for product videos. Implement server-side and return it from ./registry.ts. */
export interface ProductVideoProvider {
  readonly id: string;
  createJob(request: ProductVideoRequest): Promise<{ externalId: string; status: "queued" | "processing" }>;
  getJob(externalId: string): Promise<ProviderJobStatus>;
}