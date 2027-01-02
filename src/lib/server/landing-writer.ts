/**
 * THE ONE FILE to change to move from one free AI service to the other: set SERVICE below. Server code only.
 * Nothing here can cost money by itself: both keys must come from accounts without billing (see docs/landing-ai.md), and the
 * models are fixed in code so a setting cannot choose a paid one.
 */
import { readProposal, WRITER_SCHEMA, writerPrompt, type Facts, type Proposal } from "../landing/writer.ts";
import { ProviderProblem } from "./entitlements.ts";
import { askGemini, geminiKey, GEMINI_MODEL } from "./gemini.ts";

export const SERVICE = "gemini" as "gemini" | "groq";

type Env = Record<string, string | undefined>;
interface Writer { name: string; model: string; photos: boolean; /** Places where its free offer may not be used. */ closedIn: string[]; key: (env?: Env) => string | null; ask: (key: string, prompt: string, photo: string) => Promise<string | null> }
/** Google's free service may not serve people in the European Economic Area, Switzerland or the United Kingdom. */
const EUROPE = ["France", "Spain", "Germany", "United Kingdom"];

export const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
const WRITERS: Record<"gemini" | "groq", Writer> = {
  gemini: { name: "Google Gemini", model: GEMINI_MODEL, photos: true, closedIn: EUROPE, key: geminiKey, ask: (key, prompt, photo) => askGemini(key, prompt, photo ? [photo] : [], WRITER_SCHEMA) },
  groq: {
    name: "Groq", model: "openai/gpt-oss-120b", photos: false, closedIn: [], key: (env = process.env) => env.GROQ_API_KEY?.trim() || null,
    async ask(key, prompt) {
      let res: Response;
      try {
        res = await fetch(GROQ_URL, { method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, cache: "no-store", signal: AbortSignal.timeout(40_000),
          body: JSON.stringify({ model: "openai/gpt-oss-120b", messages: [{ role: "user", content: prompt }], response_format: { type: "json_schema", json_schema: { name: "landing", strict: true, schema: WRITER_SCHEMA } }, max_completion_tokens: 3000 }) });
      } catch { throw new ProviderProblem(502, "provider_error", "The AI did not answer."); }
      if (!res.ok) { console.error("Groq request failed", { status: res.status }); throw new ProviderProblem(res.status === 429 ? 429 : 502, res.status === 429 ? "quota_exhausted" : "provider_error", "The AI did not answer."); }
      const body = (await res.json().catch(() => null)) as { choices?: { message?: { content?: string } }[] } | null;
      return body?.choices?.[0]?.message?.content ?? null;
    },
  },
};

export const writer = () => WRITERS[SERVICE];
export const writerOpen = (country: string, env?: Env) => Boolean(writer().key(env)) && !writer().closedIn.includes(country);

/** One call for every text of a page. */
export async function writeLanding(facts: Facts, photo: string): Promise<Proposal> {
  const w = writer(), key = w.key();
  if (!key) throw new ProviderProblem(503, "not_configured", "The AI is not connected.");
  const proposal = readProposal((await w.ask(key, writerPrompt(facts), w.photos ? photo : "")) ?? "", facts);
  if (!proposal) throw new ProviderProblem(502, "unreadable", "The AI answer could not be used.");
  return proposal;
}
