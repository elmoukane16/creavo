import type { ConceptId, MotionId } from "./types";

export const concepts: { id: ConceptId; label: string; description: string }[] = [
  { id: "showcase", label: "Product showcase", description: "The product and its features, one per scene." },
  { id: "benefits", label: "Benefit highlights", description: "What the customer gets, one benefit per scene." },
  { id: "lifestyle", label: "Lifestyle scene", description: "The product in everyday settings with short captions." },
  { id: "offer", label: "Price reveal", description: "Product first, then your saved price." },
];

export const visualStyles = ["Cinematic", "Minimal", "Lifestyle", "Bold"];
export const motions: { id: MotionId; label: string }[] = [
  { id: "zoom-in", label: "Slow push-in" }, { id: "zoom-out", label: "Pull back" }, { id: "pan", label: "Side pan" }, { id: "still", label: "Still" },
];
export const musicMoods = ["None", "Calm", "Upbeat", "Elegant"];
export const videoDurations = [10, 15, 20, 30];