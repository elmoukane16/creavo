/**
 * Product analysis with Google's free Gemini tier. Server code only: it receives GEMINI_API_KEY.
 * Request and reply format: https://aistudio.google.com/api-reference/interactions-api
 */
import { buildPrompt, parseProfile, PROFILE_SCHEMA, type AnalysisContext, type ProductProfile } from "../launch/profile.ts";
import { ProviderProblem } from "./entitlements.ts";

export const GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/interactions";
/** Input and output are free of charge on the free tier and images are accepted. Fixed in code so a setting cannot select a paid-only model. */
export const GEMINI_MODEL = "gemini-helium";
const TIMEOUT_MS = 40_000;

export const geminiKey = (env: Record<string, string | undefined> = process.env) => env.GEMINI_API_KEY?.trim() || null;

interface Reply {
  status?: string;
  steps?: { type?: string; content?: { type?: string; text?: string }[] }[];
  error?: { code?: string };
}

const BLOCKED = ["safety", "recitation", "language", "prohibited_content", "content_blocked"];

function problem(status: number, code = ""): ProviderProblem {
  if (BLOCKED.includes(code)) return new ProviderProblem(422, "blocked", "Google declined to analyse this product. Fill in the details by hand.");
  if (code === "quota_exceeded") return new ProviderProblem(429, "quota_exhausted", "Today's free AI limit is used up. It resets at midnight Pacific time. You can fill in the details by hand.");
  if (status === 429) return new ProviderProblem(429, "busy", "The free AI service is busy. Wait a minute and try again, or fill in the details by hand.");
  if ([401, 402, 403].includes(status)) return new ProviderProblem(503, "key_rejected", "Google did not accept STORAVID's AI key. You can fill in the details by hand.");
  return new ProviderProblem(502, "provider_error", "Google's AI did not answer. Try again, or fill in the details by hand.");
}

/** One request, one JSON answer. Nothing is kept for a later request. */
export async function askGemini(key: string, prompt: string, images: string[], schema: object): Promise<string | null> {
  let res: Response;
  let reply: Reply | null;
  try {
    res = await fetch(GEMINI_URL, {
      method: "POST",
      headers: { "x-goog-api-key": key, "Content-Type": "application/json", "Api-Revision": "2026-05-20" },
      body: JSON.stringify({
        model: GEMINI_MODEL,
        store: false, // Google keeps no copy of the conversation for later requests.
        input: [{ type: "text", text: prompt }, ...images.map((data) => ({ type: "image", data, mime_type: "image/jpeg" }))],
        response_format: { type: "text", mime_type: "application/json", schema },
        generation_config: { thinking_level: "low" },
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    reply = (await res.json().catch(() => null)) as Reply | null;
  } catch {
    throw problem(504);
  }

  if (!res.ok || reply?.error) {
    // The code is safe to log; the key and the merchant's content are not logged.
    console.error("Gemini request failed", { status: res.status, code: reply?.error?.code });
    throw problem(res.status, reply?.error?.code);
  }
  const text = (reply?.steps ?? []).filter((s) => s.type === "model_output").flatMap((s) => s.content ?? [])
    .filter((c) => c.type === "text").map((c) => c.text ?? "").join("");
  return reply?.status === "completed" ? text : null;
}

export async function analyzeProduct(key: string, images: string[], context: AnalysisContext): Promise<ProductProfile> {
  const text = await askGemini(key, buildPrompt(context), images, PROFILE_SCHEMA);
  const profile = text === null ? null : parseProfile(text, context.notes);
  if (!profile) throw new ProviderProblem(502, "unreadable", "The AI answer was incomplete. Try again, or fill in the details by hand.");
  return profile;
}
