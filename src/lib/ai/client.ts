import type { GenerationJob, GenerationRequest } from "./types";

export class AiNotConfiguredError extends Error {
  constructor() {
    super("No AI provider is connected for this tool yet.");
    this.name = "AiNotConfiguredError";
  }
}

/** A message from the server that is safe to show, such as "sign in" or "not enough credits". */
export class AiRequestError extends Error {}

/** Browser-safe entry point. Talks only to our own API route, never to a vendor. */
export async function generate(request: GenerationRequest): Promise<GenerationJob> {
  const res = await fetch("/api/ai/generate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(request),
  });
  if (res.status === 501) throw new AiNotConfiguredError();
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { message?: string } | null;
    throw new AiRequestError(body?.message ?? "Generation request failed.");
  }
  return (await res.json()) as GenerationJob;
}