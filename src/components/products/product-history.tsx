"use client";

import * as React from "react";
import Link from "next/link";
import { AlertTriangle, Clapperboard, FileText, History, ImageIcon, LayoutTemplate, RefreshCw, Trash2, type LucideIcon } from "lucide-react";
import { useT } from "@/lib/i18n/use-t";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { SegmentedFilter } from "@/components/ui/tabs";
import { EmptyState } from "@/components/shared/empty-state";
import { StatusBadge } from "@/components/shared/status-badge";
import { assetKinds, assetRepository, type AssetKind } from "@/lib/assets";
import { useAssets } from "@/lib/assets/use-assets";
import { formatDate } from "@/lib/utils";

type Filter = "all" | AssetKind;
const icons: Record<AssetKind, LucideIcon> = { video: Clapperboard, image: ImageIcon, copy: FileText, "landing-page": LayoutTemplate };

/** Assets generated for one product. Fed by the generation tools via assetRepository.add(). */
export function ProductHistory({ productId }: { productId: string }) {
  const tr = useT();
  const { assets, error, loading, refresh } = useAssets(productId);
  const [filter, setFilter] = React.useState<Filter>("all");
  const [removeError, setRemoveError] = React.useState<string | null>(null);

  async function remove(id: string) {
    setRemoveError(null);
    try { await assetRepository.remove(id); await refresh(); }
    catch (e) { setRemoveError(e instanceof Error ? e.message : "Could not remove the item."); }
  }

  const all = assets ?? [];
  const rows = filter === "all" ? all : all.filter((a) => a.kind === filter);
  const kindMeta = assetKinds.find((k) => k.kind === filter);

  return (
    <Card>
      <CardHeader>
        <div><CardTitle>{tr("Project history")}</CardTitle><CardDescription>{tr("Everything generated for this product")}</CardDescription></div>
      </CardHeader>
      <CardContent>
        {error ? (
          <EmptyState icon={AlertTriangle} title={tr("Could not load project history")} description={tr(error)}>
            <Button variant="outline" onClick={() => void refresh()}><RefreshCw /> {tr("Try again")}</Button>
          </EmptyState>
        ) : loading ? (
          <div role="status" aria-label={tr("Loading project history")} className="space-y-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-16" />)}</div>
        ) : (
          <>
            <SegmentedFilter<Filter>
              value={filter} onChange={setFilter}
              options={[{ value: "all", label: `All (${all.length})` }, ...assetKinds.map((k) => ({ value: k.kind as Filter, label: `${tr(k.plural)} (${all.filter((a) => a.kind === k.kind).length})` }))]}
            />
            {removeError && <p role="alert" className="mt-4 rounded-field bg-danger-soft p-3 text-sm text-danger">{tr(removeError)}</p>}

            {rows.length === 0 ? (
              <EmptyState
                icon={History}
                title={filter === "all" ? tr("Nothing generated yet") : tr("No {x} yet", { x: tr(kindMeta?.plural ?? "").toLowerCase() })}
                description={filter === "all" ? tr("Videos, images, copy and landing pages you create for this product will be saved here.") : tr("{x} created for this product will appear here.", { x: tr(kindMeta?.plural ?? "") })}
              >
                <Button asChild variant="outline">
                  <Link href={`${filter === "all" ? "/ugc-studio" : kindMeta!.toolHref}?product=${encodeURIComponent(productId)}`}>
                    {tr("Open {x}", { x: filter === "all" ? tr("AI UGC Studio") : tr(kindMeta!.toolLabel) })}
                  </Link>
                </Button>
              </EmptyState>
            ) : (
              <ul className="mt-5 divide-y divide-line">
                {rows.map((a) => {
                  const Icon = icons[a.kind];
                  return (
                    <li key={a.id} className="flex items-center gap-4 py-3.5">
                      {a.kind === "image" && a.url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={a.url} alt="" className="size-12 shrink-0 rounded-field object-cover" />
                      ) : (
                        <span className="grid size-12 shrink-0 place-items-center rounded-field bg-cream"><Icon className="size-5 text-muted" /></span>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{a.title}</p>
                        {a.text && (
                          <details className="text-sm">
                            <summary className="cursor-pointer text-xs text-muted underline underline-offset-2">{tr("Read")}</summary>
                            <p className="mt-2 whitespace-pre-line break-words">{a.text}</p>
                          </details>
                        )}
                        {a.url && /^(\/(?!\/)|https?:\/\/)/i.test(a.url) && a.kind !== "image" && (
                          <a href={a.url} className="text-xs text-muted underline underline-offset-2" {...(a.url.startsWith("/") ? {} : { target: "_blank", rel: "noreferrer" })}>{tr("Open")}</a>
                        )}
                        <p className="truncate text-xs text-muted">{a.source.replace(/-/g, " ")} · {formatDate(a.createdAt)}{a.creditsUsed ? tr(" · {creditsUsed} credits", { creditsUsed: a.creditsUsed }) : ""}</p>
                      </div>
                      <Badge tone="outline" className="hidden sm:inline-flex">{tr(assetKinds.find((k) => k.kind === a.kind)?.label)}</Badge>
                      <StatusBadge status={a.status === "completed" ? "Completed" : a.status} />
                      <Button variant="ghost" size="sm" onClick={() => void remove(a.id)} aria-label={tr("Remove {title}", { title: a.title })}><Trash2 /></Button>
                    </li>
                  );
                })}
              </ul>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}