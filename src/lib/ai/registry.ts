import type { AiProvider } from "./provider";
import type { GenerationKind } from "./types";

/**
 * Server-side adapter registry. No vendor is wired up yet, so every lookup
 * returns undefined and the API route answers 501.
 *
 * To integrate a vendor:
 *   1. Create `src/lib/ai/providers/<vendor>.ts` exporting an AiProvider that
 *      reads its key from `process.env` (see .env.example).
 *   2. Add it to `adapters` below.
 */
const adapters: Partial<Record<GenerationKind, AiProvider>> = {};

export function getProvider(kind: GenerationKind): AiProvider | undefined {
  return adapters[kind];
}