"use client";

import * as React from "react";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, LayoutGrid, List, Package, Plus, RefreshCw, Search, SearchX } from "lucide-react";
import { useT } from "@/lib/i18n/use-t";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { SegmentedFilter } from "@/components/ui/tabs";
import { Table, Td, Th } from "@/components/ui/table";
import { EmptyState } from "@/components/shared/empty-state";
import { StatusBadge } from "@/components/shared/status-badge";
import { productRepository } from "@/lib/products";
import { useProducts } from "@/lib/products/use-products";
import type { Product, ProductStatus } from "@/lib/products/types";
import { cn, formatCurrency, formatDate } from "@/lib/utils";
import { supabaseEnabled } from "@/lib/supabase/env";
import { CsvTools } from "./csv-tools";
import { ProductActions } from "./product-actions";
import { ProductCard } from "./product-card";
import { ProductImage } from "./product-image";

import { ImportLocalBanner } from "./import-local-banner";

type Filter = "all" | ProductStatus;
type View = "grid" | "list";

export function ProductsView() {
  const tr = useT();
  const { products, error, loading, refresh } = useProducts();
  const [filter, setFilter] = React.useState<Filter>("all");
  const [view, setView] = React.useState<View>("grid");
  const [q, setQ] = React.useState("");
  const [toDelete, setToDelete] = React.useState<Product | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [deleteError, setDeleteError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);

  React.useEffect(() => {
    const saved = localStorage.getItem("creavo.products.view");
    if (saved === "grid" || saved === "list") setView(saved);
  }, []);
  function changeView(v: View) { setView(v); localStorage.setItem("creavo.products.view", v); }

  React.useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 4000);
    return () => clearTimeout(t);
  }, [notice]);

  async function confirmDelete() {
    if (!toDelete) return;
    setBusy(true); setDeleteError(null);
    try {
      await productRepository.remove(toDelete.id);
      setNotice(`"${toDelete.name}" was deleted.`);
      setToDelete(null);
      await refresh();
    } catch (e) {
      setDeleteError(e instanceof Error ? e.message : "Could not delete the product.");
    } finally { setBusy(false); }
  }

  if (error) {
    return (
      <Card>
        <EmptyState icon={AlertTriangle} title={tr("Could not load your products")} description={tr(error)}>
          <Button variant="outline" onClick={() => void refresh()}><RefreshCw /> {tr("Try again")}</Button>
        </EmptyState>
      </Card>
    );
  }

  if (loading) {
    return (
      <div role="status" aria-label={tr("Loading products")}>
        <Skeleton className="mb-6 h-12 w-full" />
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="aspect-[4/5]" />)}
        </div>
      </div>
    );
  }

  const banner = <ImportLocalBanner onDone={() => void refresh()} />;

  const all = products ?? [];
  const tools = supabaseEnabled && <CsvTools products={all} onImported={refresh} />;
  if (all.length === 0) {
    return (
      <>
      {banner}
      <Card>
        <EmptyState icon={Package} title={tr("Create your first product")} description={tr("STORAVID works product-first: save a product once, then generate videos, images, copy and landing pages from it.")}>
          <div className="flex flex-wrap justify-center gap-2"><Button asChild variant="accent"><Link href="/products/new"><Plus /> {tr("Add product")}</Link></Button>{tools}</div>
        </EmptyState>
      </Card>
      </>
    );
  }

  const rows = all.filter((p) => (filter === "all" || p.status === filter) && `${p.name} ${tr(p.category)} ${tr(p.targetCountry)}`.toLowerCase().includes(q.trim().toLowerCase()));
  const count = (s: ProductStatus) => all.filter((p) => p.status === s).length;

  return (
    <>
      {banner}
      {tools && <div className="mb-4 flex flex-wrap gap-2">{tools}</div>}
      {notice && (
        <p role="status" className="mb-4 flex items-center gap-2 rounded-field bg-success-soft px-3 py-2 text-sm text-success"><CheckCircle2 className="size-4" /> {tr(notice)}</p>
      )}
      <div className="mb-6 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <SegmentedFilter<Filter>
          value={filter} onChange={setFilter}
          options={[
            { value: "all", label: `All (${all.length})` }, { value: "active", label: `Active (${count("active")})` },
            { value: "draft", label: `Draft (${count("draft")})` }, { value: "archived", label: `Archived (${count("archived")})` },
          ]}
        />
        <div className="flex gap-2">
          <div className="relative flex-1 lg:w-72 lg:flex-none">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr("Search products")} className="pl-9" aria-label={tr("Search products")} />
          </div>
          <div className="inline-flex rounded-full border border-line bg-field p-0.5" role="group" aria-label={tr("View")}>
            {([["grid", LayoutGrid, "Grid view"], ["list", List, "List view"]] as const).map(([v, Icon, label]) => (
              <button key={v} onClick={() => changeView(v)} aria-label={tr(label)} aria-pressed={view === v} className={cn("grid size-9 place-items-center rounded-full transition-colors", view === v ? "bg-accent text-on-accent" : "text-muted hover:text-ink")}>
                <Icon className="size-4" />
              </button>
            ))}
          </div>
        </div>
      </div>

      {rows.length === 0 ? (
        <Card>
          <EmptyState icon={SearchX} title={tr("No products match")} description={tr("Try a different search term or status filter.")}>
            <Button variant="outline" onClick={() => { setQ(""); setFilter("all"); }}>{tr("Clear filters")}</Button>
          </EmptyState>
        </Card>
      ) : view === "grid" ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {rows.map((p, i) => <ProductCard key={p.id} product={p} seed={i} onDelete={() => { setDeleteError(null); setToDelete(p); }} />)}
        </div>
      ) : (
        <Card>
          <Table>
            <thead><tr><Th>{tr("Product")}</Th><Th>{tr("Market")}</Th><Th>{tr("Price")}</Th><Th>{tr("Status")}</Th><Th>{tr("Updated")}</Th><Th><span className="sr-only">{tr("Actions")}</span></Th></tr></thead>
            <tbody>
              {rows.map((p, i) => (
                <tr key={p.id} className="hover:bg-cream/40">
                  <Td label={tr("Product")}>
                    <Link href={`/products/${p.id}`} className="flex items-center gap-3">
                      <ProductImage product={p} seed={i} className="size-11 shrink-0 rounded-field" />
                      <span><span className="flex items-center gap-2 font-medium">{p.name}{p.isDemo && <Badge tone="accent">{tr("Demo")}</Badge>}</span><span className="text-xs text-muted">{tr(p.category)}</span></span>
                    </Link>
                  </Td>
                  <Td label={tr("Market")} className="text-muted">{tr(p.targetCountry)} · {tr(p.targetLanguage)}</Td>
                  <Td label={tr("Price")} className="font-medium">{formatCurrency(p.price, p.currency)}</Td>
                  <Td label={tr("Status")}><StatusBadge status={p.status} /></Td>
                  <Td label={tr("Updated")} className="text-muted">{formatDate(p.updatedAt)}</Td>
                  <Td className="text-right"><div className="flex justify-end"><ProductActions id={p.id} name={p.name} onDelete={() => { setDeleteError(null); setToDelete(p); }} /></div></Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
      )}

      <ConfirmDialog
        open={toDelete !== null} busy={busy} error={deleteError}
        title={tr("Delete this product?")}
        description={<>{tr("“{x}” and its images will be permanently removed. This cannot be undone.", { x: toDelete?.name })}</>}
        onConfirm={confirmDelete} onCancel={() => setToDelete(null)}
      />
    </>
  );
}