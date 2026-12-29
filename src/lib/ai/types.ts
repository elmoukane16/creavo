export type GenerationKind = "ugc-video" | "product-video" | "image" | "copy" | "product-description" | "landing-page";

export interface GenerationRequest {
  kind: GenerationKind;
  /** Flat form values collected from the studio form. */
  input: Record<string, string>;
}

export interface GenerationJob {
  id: string;
  status: "queued" | "processing" | "completed" | "failed";
  /** URL of generated media (video / image), when applicable. */
  outputUrl?: string;
  /** Generated text, for copy generation. */
  outputText?: string;
  creditsUsed?: number;
}

export const generationKinds: GenerationKind[] = ["ugc-video", "product-video", "image", "copy", "product-description", "landing-page"];