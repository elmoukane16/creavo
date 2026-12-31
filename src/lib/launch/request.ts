/** Checks what the browser asks the server to analyse. Nothing may reach Google unless this returns `ok`. */
import { countryNames } from "../currency.ts";
import { languages } from "../products/options.ts";
import { CONSENT_VERSION } from "./consent.ts";
import type { AnalysisContext } from "./profile.ts";

export const MAX_ANALYSIS_IMAGES = 3;
export const MAX_NOTES = 600;
/** Hosting limits request bodies to a few megabytes; three reduced photos are far below this. */
export const MAX_REQUEST_CHARS = 4_000_000;

export type AnalysisRequest = { ok: true; images: string[]; context: AnalysisContext } | { ok: false; status: 400 | 403; error: string; message: string };

const refuse = (error: string, message: string, status: 400 | 403 = 400): AnalysisRequest => ({ ok: false, status, error, message });

/** Email addresses and phone numbers have no place in a request to an unpaid service. */
export const hasContactDetails = (text: string) => /[^\s@]+@[^\s@]+\.[a-z]{2,}/i.test(text) || /(?:\+|00)?\d(?:[\s().-]?\d){7,}/.test(text);

export function readAnalysisRequest(body: unknown): AnalysisRequest {
  const b = (typeof body === "object" && body !== null ? body : {}) as Record<string, unknown>;
  if (b.consent !== CONSENT_VERSION) return refuse("consent_required", "Agree to Google's data terms before using AI analysis.", 403);

  const images = Array.isArray(b.images) ? b.images : [];
  if (images.length < 1 || images.length > MAX_ANALYSIS_IMAGES) return refuse("invalid_request", `Send between 1 and ${MAX_ANALYSIS_IMAGES} photos.`);
  // "/9j/" is how every JPEG starts once written as base64.
  if (!images.every((i): i is string => typeof i === "string" && i.startsWith("/9j/") && /^[A-Za-z0-9+/]+={0,2}$/.test(i))) {
    return refuse("invalid_request", "A photo could not be read.");
  }
  if (images.reduce((n, i) => n + i.length, 0) > MAX_REQUEST_CHARS) return refuse("invalid_request", "The photos are too large.");

  const { country, language, notes = "" } = b;
  if (typeof country !== "string" || !countryNames.includes(country)) return refuse("invalid_request", "Choose a target country.");
  if (typeof language !== "string" || !languages.includes(language)) return refuse("invalid_request", "Choose a content language.");
  if (typeof notes !== "string" || notes.length > MAX_NOTES) return refuse("invalid_request", `Notes can be up to ${MAX_NOTES} characters.`);
  if (hasContactDetails(notes)) return refuse("private_details", "Remove phone numbers and email addresses from the notes.");
  return { ok: true, images, context: { country, language: language === "Other" ? "the main language of the target country" : language, notes } };
}
