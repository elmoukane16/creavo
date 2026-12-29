import type { AiCreator, AspectRatio, BackgroundId, LanguageCode, ScriptSections, VideoTypeId } from "./types";

/** Product facts sent to a provider. Built from the saved profile; contains no media. */
export interface UgcProductBrief {
  name: string;
  description: string;
  category: string;
  features: string[];
  benefits: string[];
  market: { country: string; language: string; audience: string; tone: string };
}

export interface VideoJobRequest {
  projectId: string;
  product: UgcProductBrief;
  /** Public/signed URLs of product images. Upload to storage first; empty in the local MVP. */
  imageUrls: string[];
  creatorId: string;
  voice: { id: string; speed: number; tone: string; accent: string | null };
  language: LanguageCode;
  videoType: VideoTypeId;
  script: string;
  aspectRatio: AspectRatio;
  durationSec: number;
  subtitles: boolean;
  background: BackgroundId;
}

export interface ProviderJobStatus {
  status: "queued" | "processing" | "completed" | "failed";
  videoUrl?: string;
  thumbnailUrl?: string;
  error?: string;
}

export interface ScriptRequest {
  product: UgcProductBrief;
  videoType: VideoTypeId;
  language: LanguageCode;
  durationSec: number;
  tone: string;
  /** Rules every script provider must obey. */
  rules: string[];
  /** Number of alternative versions wanted. */
  alternatives: number;
}

/**
 * Vendor adapter contract. Implementations live server-side in src/lib/ugc/providers/<vendor>.ts,
 * read their API key from process.env, and are registered in ./registry.ts. Nothing here is
 * vendor specific, so providers can be swapped or combined (e.g. one for scripts, one for video).
 */
export interface VideoProvider {
  readonly id: string;
  /** Pricing is optional: only return it when the vendor's real pricing is configured. */
  pricing(): { creditsPerSecond: number } | null;
  createJob(request: VideoJobRequest): Promise<{ externalId: string; status: "queued" | "processing" }>;
  getJob(externalId: string): Promise<ProviderJobStatus>;
  /** Licensed avatar catalog. Omit to keep using the demo placeholders. */
  listCreators?(): Promise<AiCreator[]>;
}

export interface ScriptProvider {
  readonly id: string;
  generate(request: ScriptRequest): Promise<ScriptSections[]>;
}

export const SCRIPT_RULES = [
  "Use only facts present in the product brief.",
  "Never invent specifications, prices, discounts, testimonials, reviews, statistics or performance claims.",
  "Write in the requested language and tone, for the stated target audience.",
  "Follow the structure: hook, problem, product introduction, benefits, call to action.",
];