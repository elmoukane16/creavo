import type { GenerationJob, GenerationKind, GenerationRequest } from "./types";

/**
 * Contract every AI vendor adapter must satisfy. Implement one adapter per
 * GenerationKind and register it in `registry.ts`. Adapters run server-side
 * only, so API keys stay in environment variables and never reach the browser.
 */
export interface AiProvider {
  kind: GenerationKind;
  generate(request: GenerationRequest): Promise<GenerationJob>;
  /** Optional polling for long-running jobs such as video. */
  getJob?(jobId: string): Promise<GenerationJob>;
}