import type { AspectRatio, BackgroundId, LanguageCode, ScriptSections, VideoTypeId } from "@/lib/ugc/types";
import { emptySections } from "@/lib/ugc/script";

export interface UgcDraft {
  creatorId: string | null;
  videoType: VideoTypeId;
  language: LanguageCode;
  voiceGender: "female" | "male";
  voiceId: string | null;
  voiceSpeed: number;
  voiceTone: string;
  voiceAccent: string | null;
  marketingTone: string;
  aspectRatio: AspectRatio;
  durationSec: number;
  subtitles: boolean;
  background: BackgroundId;
  sections: ScriptSections;
  scriptId: string | null;
  scriptSource: "manual" | "outline" | "ai";
}

export const defaultDraft: UgcDraft = {
  creatorId: null, videoType: "testimonial", language: "en", voiceGender: "female", voiceId: null, voiceSpeed: 1, voiceTone: "Friendly",
  voiceAccent: null, marketingTone: "Friendly", aspectRatio: "9:16", durationSec: 30, subtitles: true, background: "home",
  sections: emptySections, scriptId: null, scriptSource: "manual",
};

export type DraftUpdate = (patch: Partial<UgcDraft>) => void;