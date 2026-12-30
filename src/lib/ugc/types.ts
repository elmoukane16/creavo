export type LanguageCode = "fr" | "en" | "ar" | "ary";
export type AspectRatio = "9:16" | "1:1" | "16:9";
export type VideoTypeId = "testimonial" | "product-review" | "unboxing" | "demonstration" | "problem-solution" | "talking-head" | "lifestyle";
export type BackgroundId = "home" | "studio" | "outdoor" | "office" | "neutral";

export interface Voice {
  id: string;
  label: string;
  gender: "female" | "male";
  languages: LanguageCode[];
  /** Accents offered per language. Only voices that define accents expose an accent selector. */
  accents?: Partial<Record<LanguageCode, string[]>>;
}

export interface CreatorLook {
  skin: string;
  hair: string;
  hairStyle: "short" | "long" | "bun" | "curly" | "cap";
  top: string;
}

export interface AiCreator {
  id: string;
  name: string;
  gender: "female" | "male";
  ageRange: "18-24" | "25-34" | "35-44" | "45+";
  style: string;
  languages: LanguageCode[];
  voiceAvailable: boolean;
  /** Demo placeholders are generic illustrations, not real people. */
  isPlaceholder: boolean;
  previewUrl: string | null;
  /** Drives the illustrated placeholder. Ignored when previewUrl is set. */
  look?: CreatorLook;
}

export interface ScriptSections { hook: string; problem: string; product: string; benefits: string; cta: string }

export interface UgcScript {
  id: string;
  ownerId: string;
  productId: string;
  version: number;
  language: LanguageCode;
  videoType: VideoTypeId;
  sections: ScriptSections;
  source: "manual" | "outline" | "ai";
  createdAt: string;
}

export type ProjectStatus = "draft" | "queued" | "processing" | "completed" | "failed";

export interface UgcProject {
  id: string;
  ownerId: string;
  productId: string;
  title: string;
  creatorId: string;
  videoType: VideoTypeId;
  language: LanguageCode;
  voiceId: string;
  voiceSpeed: number;
  voiceTone: string;
  voiceAccent: string | null;
  aspectRatio: AspectRatio;
  durationSec: number;
  subtitles: boolean;
  background: BackgroundId;
  scriptId: string;
  /** Snapshot of the script at generation time, so the library works even if versions change. */
  scriptText: string;
  /** The script as last edited, used to reopen the project. */
  scriptSections?: ScriptSections | null;
  status: ProjectStatus;
  createdAt: string;
  updatedAt: string;
}

export type JobStatus = "queued" | "processing" | "completed" | "failed";

export interface VideoGenerationJob {
  id: string;
  ownerId: string;
  projectId: string;
  productId: string;
  /** Provider id reported by the server, empty until a provider accepts the job. */
  provider: string;
  externalId: string | null;
  status: JobStatus;
  errorCode: string | null;
  error: string | null;
  attempts: number;
  assetId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ProviderCapabilities {
  configured: boolean;
  /** Present only when a real provider has configured pricing. */
  pricing: { creditsPerSecond: number } | null;
}