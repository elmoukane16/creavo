import type { AspectRatio, ProjectStatus } from "@/lib/ugc/types";

export type ConceptId = "showcase" | "benefits" | "lifestyle" | "offer";
export type MotionId = "zoom-in" | "zoom-out" | "pan" | "still";

export interface Scene {
  id: string;
  /** Product image id, or null when the product has no image. */
  imageId: string | null;
  caption: string;
  seconds: number;
}

export interface VideoSettingsValues {
  concept: ConceptId;
  aspectRatio: AspectRatio;
  durationSec: number;
  visualStyle: string;
  motion: MotionId;
  music: string;
  captions: boolean;
}

export interface VideoProject extends VideoSettingsValues {
  id: string;
  ownerId: string;
  productId: string;
  title: string;
  imageIds: string[];
  scenes: Scene[];
  notes: string;
  status: ProjectStatus;
  createdAt: string;
  updatedAt: string;
}