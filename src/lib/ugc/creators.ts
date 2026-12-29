import type { AiCreator, CreatorLook } from "./types";

/**
 * DEMO PLACEHOLDER LIBRARY. Generic illustrated placeholders, not real people; no likeness of any
 * real person is used. When a provider implements VideoProvider.listCreators, GET /api/ugc/creators
 * serves its licensed catalog instead and these are no longer shown. Language / voice flags here
 * only reflect what this sample catalog declares.
 */
const base = { isPlaceholder: true, previewUrl: null } as const;
const look = (skin: string, hair: string, hairStyle: CreatorLook["hairStyle"], top: string): CreatorLook => ({ skin, hair, hairStyle, top });

export const demoCreators: AiCreator[] = [
  { id: "demo-f-01", name: "Creator F-01", gender: "female", ageRange: "25-34", style: "Casual vlogger", languages: ["fr", "en", "ary"], voiceAvailable: true, look: look("#e8c4a0", "#3b2a20", "long", "#f07842"), ...base },
  { id: "demo-f-02", name: "Creator F-02", gender: "female", ageRange: "18-24", style: "Trendy, upbeat", languages: ["en", "fr"], voiceAvailable: true, look: look("#c98f6b", "#1c1c1c", "bun", "#171717"), ...base },
  { id: "demo-f-03", name: "Creator F-03", gender: "female", ageRange: "35-44", style: "Warm, trustworthy", languages: ["fr", "ar", "ary"], voiceAvailable: true, look: look("#a8714e", "#2b1d16", "curly", "#d9d3c7"), ...base },
  { id: "demo-f-04", name: "Creator F-04", gender: "female", ageRange: "45+", style: "Calm expert", languages: ["en", "fr"], voiceAvailable: true, look: look("#f1d3b8", "#b9b4ab", "short", "#5b6b73"), ...base },
  { id: "demo-m-01", name: "Creator M-01", gender: "male", ageRange: "25-34", style: "Friendly everyday", languages: ["fr", "en", "ar"], voiceAvailable: true, look: look("#d9a982", "#241a14", "short", "#3d5a80"), ...base },
  { id: "demo-m-02", name: "Creator M-02", gender: "male", ageRange: "18-24", style: "Energetic, social-first", languages: ["en"], voiceAvailable: true, look: look("#8d5a3c", "#141414", "cap", "#f07842"), ...base },
  { id: "demo-m-03", name: "Creator M-03", gender: "male", ageRange: "35-44", style: "Professional presenter", languages: ["fr", "en", "ar", "ary"], voiceAvailable: true, look: look("#c68e6a", "#2a2018", "short", "#171717"), ...base },
  { id: "demo-m-04", name: "Creator M-04", gender: "male", ageRange: "45+", style: "Relaxed storyteller", languages: ["en", "fr"], voiceAvailable: false, look: look("#ecc9a5", "#9a9a9a", "curly", "#6b705c"), ...base },
];

/** @deprecated kept for existing imports; prefer useCreators(). */
export const creators = demoCreators;