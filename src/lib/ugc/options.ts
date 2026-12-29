import type { AspectRatio, BackgroundId, LanguageCode, VideoTypeId } from "./types";

export const videoTypes: { id: VideoTypeId; label: string; description: string }[] = [
  { id: "testimonial", label: "Customer Testimonial", description: "A creator shares a first-person experience with the product." },
  { id: "product-review", label: "Review", description: "An honest-sounding review covering what the product does." },
  { id: "unboxing", label: "Unboxing", description: "The creator opens the package and reacts to the first impression." },
  { id: "demonstration", label: "Product Demo", description: "Shows how the product is used, step by step." },
  { id: "problem-solution", label: "Problem / Solution", description: "Starts from an everyday problem, then presents the product as the answer." },
  { id: "talking-head", label: "Talking Head", description: "The creator speaks straight to camera about the product." },
  { id: "lifestyle", label: "Lifestyle Advertisement", description: "The product in everyday scenes with a short voice-over." },
];

/** Add a language here (and voices/creators that support it) to extend the studio. */
export const languages: { code: LanguageCode; label: string; rtl?: boolean }[] = [
  { code: "fr", label: "French" },
  { code: "en", label: "English" },
  { code: "ar", label: "Arabic", rtl: true },
  { code: "ary", label: "Moroccan Darija", rtl: true },
];

export function languageFromProduct(targetLanguage: string): LanguageCode {
  const v = targetLanguage.toLowerCase();
  if (v.includes("darija")) return "ary";
  if (v.startsWith("arab")) return "ar";
  if (v.startsWith("fr")) return "fr";
  return "en";
}

export const aspectRatios: { value: AspectRatio; label: string; hint: string }[] = [
  { value: "9:16", label: "9:16", hint: "TikTok, Reels, Shorts" },
  { value: "1:1", label: "1:1", hint: "Feed posts" },
  { value: "16:9", label: "16:9", hint: "YouTube, web" },
];

export const durations = [15, 30, 45, 60];

export const backgrounds: { id: BackgroundId; label: string }[] = [
  { id: "home", label: "Home interior" },
  { id: "studio", label: "Studio" },
  { id: "outdoor", label: "Outdoor" },
  { id: "office", label: "Office" },
  { id: "neutral", label: "Neutral / plain" },
];

export const voiceTones = ["Friendly", "Enthusiastic", "Calm", "Professional", "Urgent"];