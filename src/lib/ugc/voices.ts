import type { AiCreator, LanguageCode, Voice } from "./types";

/** DEMO voice catalog. Final availability is defined by the connected provider. */
export const voices: Voice[] = [
  { id: "v-fr-f1", label: "Voice FR-F1", gender: "female", languages: ["fr"], accents: { fr: ["Standard French", "Moroccan French"] } },
  { id: "v-fr-m1", label: "Voice FR-M1", gender: "male", languages: ["fr"], accents: { fr: ["Standard French", "Moroccan French"] } },
  { id: "v-en-f1", label: "Voice EN-F1", gender: "female", languages: ["en"], accents: { en: ["American", "British"] } },
  { id: "v-en-m1", label: "Voice EN-M1", gender: "male", languages: ["en"], accents: { en: ["American", "British"] } },
  { id: "v-ar-f1", label: "Voice AR-F1", gender: "female", languages: ["ar"] },
  { id: "v-ar-m1", label: "Voice AR-M1", gender: "male", languages: ["ar"] },
  { id: "v-ary-f1", label: "Voice DAR-F1", gender: "female", languages: ["ary"] },
  { id: "v-ary-m1", label: "Voice DAR-M1", gender: "male", languages: ["ary"] },
];

/** Voices usable with this creator for the chosen language and gender. Empty = not supported. */
export function voicesFor(creator: AiCreator | undefined, language: LanguageCode, gender: "female" | "male"): Voice[] {
  if (!creator || !creator.voiceAvailable || !creator.languages.includes(language)) return [];
  return voices.filter((v) => v.gender === gender && v.languages.includes(language));
}