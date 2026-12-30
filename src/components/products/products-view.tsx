"use client";

import * as React from "react";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, LayoutGrid, List, Package, Plus, RefreshCw, Search, SearchX, Sparkles } from "lucide-react";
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
import { useUser } from "@/components/providers/user-provider";
import { productRepository } from "@/lib/products";
import { useProducts } from "@/lib/products/use-products";
import type { Product, ProductStatus } from "@/lib/products/types";
import { cn, formatCurrency, formatDate } from "@/lib/utils";
import { ProductActions } from "./product-actions";
import { ProductCard } from "./product-card";
import { ProductImage } from "./product-image";

import { ImportLocalBanner } from "./import-local-banner";

type Filter = "all" | ProductStatus;
type View = "grid" | "list";

export function ProductsView() {
  const user = useUser();
  const { products, error, loading, refresh } = useProducts();
  const [filter, setFilter] = React.useState<Filter>("all");
  const [view, setView] = React.useState<View>("grid");
  const [q, setQ] = React.useState("");
  const [toDelete, setToDelete] = React.useState<Product | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [deleteError, setDeleteError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [seeding, setSeeding] = React.useState(false);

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

  async function loadSamples() {
    setSeeding(true);
    try { await productRepository.seedDemo(user.id); await refresh(); } finally { setSeeding(false); }
  }

  if (error) {
    return (
      <Card>
        <EmptyState icon={AlertTriangle} title="Could not load your products" description={error}>
          <Button variant="outline" onClick={() => void refresh()}><RefreshCw /> Try again</Button>
        </EmptyState>
      </Card>
    );
  }

  if (loading) {
    return (
      <div role="status" aria-label="Loading products">
        <Skeleton className="mb-6 h-12 w-full" />
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="aspect-[4/5]" />)}
        </div>
      </div>
    );
  }

  const banner = <ImportLocalBanner onDone={() => void refresh()} />;

  const all = products ?? [];
  if (all.length === 0) {
    return (
      <>
      {banner}
      <Card>
        <EmptyState icon={Package} title="Create your first product" description="STORAVID works product-first: save a product once, then generate videos, images, copy and landing pages from it.">
          <div className="flex flex-wrap justify-center gap-2">
            <Button asChild variant="accent"><Link href="/products/new"><Plus /> Add product</Link></Button>
            <Button variant="outline" onClick={loadSamples} disabled={seeding}><Sparkles /> Load sample products</Button>
          </div>
        </EmptyState>
      </Card>
      </>
    );
  }

  const rows = all.filter((p) => (filter === "all" || p.status === filter) && `${p.name} ${p.category} ${p.targetCountry}`.toLowerCase().includes(q.trim().toLowerCase()));
  const count = (s: ProductStatus) => all.filter((p) => p.status === s).length;

  return (
    <>
      {banner}
      {notice && (
        <p role="status" className="mb-4 flex items-center gap-2 rounded-lg bg-success-soft px-3 py-2 text-sm text-success"><CheckCircle2 className="size-4" /> {notice}</p>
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
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search products" className="pl-9" aria-label="Search products" />
          </div>
          <div className="inline-flex rounded-lg border border-line p-0.5" role="group" aria-label="View">
            {([["grid", LayoutGrid, "Grid view"], ["list", List, "List view"]] as const).map(([v, Icon, label]) => (
              <button key={v} onClick={() => changeView(v)} aria-label={label} aria-pressed={view === v} className={cn("grid size-9 place-items-center rounded-md transition-colors", view === v ? "bg-ink text-white" : "text-muted hover:text-ink")}>
                <Icon className="size-4" />
              </button>
            ))}
          </div>
        </div>
      </div>

      {rows.length === 0 ? (
        <Card>
          <EmptyState icon={SearchX} title="No products match" description="Try a different search term or status filter.">
            <Button variant="outline" onClick={() => { setQ(""); setFilter("all"); }}>Clear filters</Button>
          </EmptyState>
        </Card>
      ) : view === "grid" ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {rows.map((p, i) => <ProductCard key={p.id} product={p} seed={i} onDelete={() => { setDeleteError(null); setToDelete(p); }} />)}
        </div>
      ) : (
        <Card>
          <Table>
            <thead><tr><Th>Product</Th><Th>Market</Th><Th>Price</Th><Th>Status</Th><Th>Updated</Th><Th><span className="sr-only">Actions</span></Th></tr></thead>
            <tbody>
              {rows.map((p, i) => (
                <tr key={p.id} className="hover:bg-cream/40">
                  <Td>
                    <Link href={`/products/${p.id}`} className="flex items-center gap-3">
                      <ProductImage product={p} seed={i} className="size-11 shrink-0 rounded-lg" />
                      <span><span className="flex items-center gap-2 font-medium">{p.name}{p.isDemo && <Badge tone="accent">Demo</Badge>}</span><span className="text-xs text-muted">{p.category}</span></span>
                    </Link>
                  </Td>
                  <Td className="text-muted">{p.targetCountry} · {p.targetLanguage}</Td>
                  <Td className="font-medium">{formatCurrency(p.price, p.currency)}</Td>
                  <Td><StatusBadge status={p.status} /></Td>
                  <Td className="text-muted">{formatDate(p.updatedAt)}</Td>
                  <Td className="text-right"><div className="flex justify-end"><ProductActions id={p.id} name={p.name} onDelete={() => { setDeleteError(null); setToDelete(p); }} /></div></Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
      )}

      <ConfirmDialog
        open={toDelete !== null} busy={busy} error={deleteError}
        title="Delete this product?"
        description={<>“{toDelete?.name}” and its images will be permanently removed. This cannot be undone.</>}
        onConfirm={confirmDelete} onCancel={() => setToDelete(null)}
      />
    </>
  );
}