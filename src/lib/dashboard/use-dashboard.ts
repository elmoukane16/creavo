"use client";

import * as React from "react";
import { assetRepository } from "@/lib/assets";
import type { GeneratedAsset } from "@/lib/assets/types";
import { listOrders } from "@/lib/commerce/repository";
import type { Order } from "@/lib/commerce/types";
import { listCustomers, listPages } from "@/lib/storefront/repository";
import type { Customer, LandingPage } from "@/lib/storefront/types";
import { productRepository } from "@/lib/products";
import type { Product } from "@/lib/products/types";
import { ugcRepository } from "@/lib/ugc";
import { videoRepository } from "@/lib/video/repository";
import type { VideoProject } from "@/lib/video/types";
import type { UgcProject, UgcScript, VideoGenerationJob } from "@/lib/ugc/types";

export interface DashboardData {
  products: Product[];
  assets: GeneratedAsset[];
  projects: UgcProject[];
  jobs: VideoGenerationJob[];
  scripts: UgcScript[];
  videos: VideoProject[];
  orders: Order[];
  customers: Customer[];
  pages: LandingPage[];
}

/** Reads the saved workspace data that the dashboard summarises. */
export function useDashboard(ownerId: string) {
  const [data, setData] = React.useState<DashboardData | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const refresh = React.useCallback(async () => {
    try {
      setError(null);
      const [products, assets, projects, jobs, videos, orders, customers, pages] = await Promise.all([
        productRepository.list(), assetRepository.list(), ugcRepository.listProjects(ownerId), ugcRepository.listJobs(ownerId), videoRepository.list(ownerId), listOrders(), listCustomers(), listPages(),
      ]);
      const scripts = (await Promise.all(products.map((p) => ugcRepository.listScripts(ownerId, p.id)))).flat();
      setData({ products, assets, projects, jobs, scripts, videos, orders, customers, pages });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load your workspace.");
    }
  }, [ownerId]);

  React.useEffect(() => { void refresh(); }, [refresh]);
  return { data, error, loading: data === null && !error, refresh };
}

const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

/** Work created per day over the last `days` days, from real records only. */
export function activityByDay({ assets, jobs, scripts }: DashboardData, days = 14) {
  const buckets = Array.from({ length: days }, (_, i) => {
    const date = new Date();
    date.setDate(date.getDate() - (days - 1 - i));
    return { key: dayKey(date), label: date.toLocaleDateString("en-US", { month: "short", day: "numeric" }), video: 0, image: 0, copy: 0 };
  });
  const add = (iso: string, series: "video" | "image" | "copy") => {
    const bucket = buckets.find((b) => b.key === dayKey(new Date(iso)));
    if (bucket) bucket[series] += 1;
  };
  jobs.forEach((j) => add(j.createdAt, "video"));
  assets.forEach((a) => { if (a.kind === "image") add(a.createdAt, "image"); if (a.kind === "copy") add(a.createdAt, "copy"); });
  scripts.forEach((s) => add(s.createdAt, "copy"));
  return buckets;
}