"use client";

import * as React from "react";
import { assetRepository } from "@/lib/assets";
import type { GeneratedAsset } from "@/lib/assets/types";
import { listOrders } from "@/lib/commerce/repository";
import type { Order } from "@/lib/commerce/types";
import { listPages } from "@/lib/storefront/repository";
import type { LandingPage } from "@/lib/storefront/types";
import { productRepository } from "@/lib/products";
import type { Product } from "@/lib/products/types";
import { ugcRepository } from "@/lib/ugc";
import { videoRepository } from "@/lib/video/repository";
import type { VideoProject } from "@/lib/video/types";
import type { UgcProject, VideoGenerationJob } from "@/lib/ugc/types";

export interface DashboardData {
  products: Product[];
  assets: GeneratedAsset[];
  projects: UgcProject[];
  jobs: VideoGenerationJob[];
  videos: VideoProject[];
  orders: Order[];
  pages: LandingPage[];
}

/** Reads the saved workspace data that the dashboard summarises. */
export function useDashboard(ownerId: string) {
  const [data, setData] = React.useState<DashboardData | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const refresh = React.useCallback(async () => {
    try {
      setError(null);
      const [products, assets, projects, jobs, videos, orders, pages] = await Promise.all([
        productRepository.list(), assetRepository.list(), ugcRepository.listProjects(ownerId), ugcRepository.listJobs(ownerId), videoRepository.list(ownerId), listOrders(), listPages(),
      ]);
      setData({ products, assets, projects, jobs, videos, orders, pages });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load your workspace.");
    }
  }, [ownerId]);

  React.useEffect(() => { void refresh(); }, [refresh]);
  return { data, error, loading: data === null && !error, refresh };
}
