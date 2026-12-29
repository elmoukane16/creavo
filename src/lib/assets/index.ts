import { LocalAssetRepository } from "./local-repository";
import type { AssetRepository } from "./repository";

/** Single switch point, mirroring src/lib/products/index.ts. */
export const assetRepository: AssetRepository = new LocalAssetRepository();

export * from "./types";