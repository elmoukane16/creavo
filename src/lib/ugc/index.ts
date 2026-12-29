import { LocalUgcRepository } from "./local-repository";
import type { UgcRepository } from "./repository";

export const ugcRepository: UgcRepository = new LocalUgcRepository();
export * from "./types";