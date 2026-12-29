import type { ScriptProvider, VideoProvider } from "./provider";

/**
 * Server-side adapter registry. No vendor is wired up yet, so lookups return undefined and the
 * API routes answer 501 "not_configured". To integrate a vendor:
 *   1. Add src/lib/ugc/providers/<vendor>.ts implementing VideoProvider / ScriptProvider,
 *      reading its key from process.env (see .env.example).
 *   2. Return it below (e.g. when its env var is set).
 */
export function getVideoProvider(): VideoProvider | undefined {
  return undefined;
}

export function getScriptProvider(): ScriptProvider | undefined {
  return undefined;
}