"use client";

import Link from "next/link";
import { ImageIcon } from "lucide-react";
import { useT } from "@/lib/i18n/use-t";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/shared/empty-state";
import { assetRepository } from "@/lib/assets";
import { useList } from "@/lib/commerce/use-list";
import { formatDate } from "@/lib/utils";

const loadImages = async () => (await assetRepository.list()).filter((a) => a.kind === "image");

export function RecentImages() {
  const tr = useT();
  const { items, error } = useList(loadImages);
  if (error) return <Card><EmptyState icon={ImageIcon} title={tr("Could not load your images")} description={tr(error)} /></Card>;
  if (!items) return null;
  if (items.length === 0) return <Card><EmptyState icon={ImageIcon} title={tr("No images yet")} description={tr("Images you generate are saved to their product and listed here.")} /></Card>;
  return (
    <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
      {items.slice(0, 8).map((a) => (
        <Link key={a.id} href={`/products/${a.productId}`}>
          <Card className="p-3 transition-colors hover:border-field-line">
            <p className="truncate text-sm font-medium">{a.title}</p>
            <p className="mt-1 text-xs text-muted">{formatDate(a.createdAt)}</p>
          </Card>
        </Link>
      ))}
    </div>
  );
}
