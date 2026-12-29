"use client";

import * as React from "react";
import { assetRepository } from "./index";
import type { GeneratedAsset } from "./types";

export function useAssets(productId: string) {
  const [assets, setAssets] = React.useState<GeneratedAsset[] | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const refresh = React.useCallback(async () => {
    try {
      setError(null);
      setAssets(await assetRepository.listByProduct(productId));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load project history.");
    }
  }, [productId]);

  React.useEffect(() => { void refresh(); }, [refresh]);
  return { assets, error, loading: assets === null && !error, refresh };
}