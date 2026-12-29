import type { GenerationJob, GenerationRequest } from "./types";

export class AiNotConfiguredError extends Error {
  constructor() {
    super("No AI provider is connected for this tool yet.");
    this.name = "AiNotConfiguredError";
  }
}

/** Browser-safe entry point. Talks only to our own API route, never to a vendor. */
export async function generate(request: GenerationRequest): Promise<GenerationJob> {
  const res = await fetch("/api/ai/generate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(request),
  });
  if (res.status === 501) throw new AiNotConfiguredError();
  if (!res.ok) throw new Error("Generation request failed.");
  return (await res.json()) as GenerationJob;
}