"use client";

import * as React from "react";
import { Download, Loader2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import { productRepository } from "@/lib/products";
import { productsCsv, readProductsCsv, type ProductImport } from "@/lib/products/csv";
import type { Product } from "@/lib/products/types";
import { allVariants, saveVariants } from "@/lib/products/variants-repository";
import { formatCurrency } from "@/lib/utils";

const text = (e: unknown, other: string) => (e instanceof Error ? e.message : other);

export function CsvTools({ products, onImported }: { products: Product[]; onImported: () => Promise<void> }) {
  const input = React.useRef<HTMLInputElement>(null);
  const [plan, setPlan] = React.useState<ProductImport | null>(null);
  const [progress, setProgress] = React.useState<number | null>(null);
  const [result, setResult] = React.useState<{ added: number; failed: string[] } | null>(null);
  const [problem, setProblem] = React.useState<string | null>(null);
  const [exporting, setExporting] = React.useState(false);
  // The list is read again only now: the first import moves this window to another place on the page, and would close it.
  const close = React.useCallback(() => { setPlan(null); setResult(null); if (result?.added) void onImported(); }, [result, onImported]);

  async function exportFile() {
    setProblem(null);
    setExporting(true);
    try {
      const url = URL.createObjectURL(new Blob([productsCsv(products, await allVariants())], { type: "text/csv;charset=utf-8" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = `products-${new Date().toLocaleDateString("sv-SE")}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) { setProblem(text(e, "Could not export the products.")); } finally { setExporting(false); }
  }
  async function choose(file: File | undefined) {
    if (!file) return;
    setProblem(null);
    setResult(null);
    if (file.size > 2_000_000) setProblem("Choose a CSV file under 2 MB.");
    else {
      const read = readProductsCsv(await file.text(), products);
      if (read.error) setProblem(read.error); else setPlan(read);
    }
    if (input.current) input.current.value = "";
  }
  async function run() {
    const failed: string[] = [];
    let added = 0;
    for (const [i, p] of plan!.ready.entries()) {
      setProgress((i / plan!.ready.length) * 100);
      try {
        const product = await productRepository.create(p.input, "");
        // A product without its variants would sell the wrong thing, so it is taken out again.
        if (p.variants.length) await saveVariants(product.id, p.variants.map((v) => ({ ...v, id: crypto.randomUUID() }))).catch(async (e) => { await productRepository.remove(product.id); throw e; });
        added++;
      } catch (e) { failed.push(`${p.input.name}: ${text(e, "could not be saved")}`); }
    }
    setProgress(null);
    setResult({ added, failed });
  }

  return (
    <>
      <input ref={input} type="file" accept=".csv,text/csv" className="sr-only" tabIndex={-1} aria-label="Products file to import" onChange={(e) => void choose(e.target.files?.[0])} />
      <Button variant="outline" onClick={() => input.current?.click()}><Upload /> Import</Button>
      <Button variant="outline" disabled={!products.length || exporting} onClick={() => void exportFile()}><Download /> Export</Button>
      {problem && <p role="alert" className="basis-full text-sm text-accent-ink">{problem}</p>}
      {plan && (
        <Dialog open title="Import products" onClose={progress === null ? close : () => {}}>
          {result ? (
            <div role="status" className="space-y-2 text-sm">
              <p>{result.added} {result.added === 1 ? "product" : "products"} added as drafts. Add photos before you sell them.</p>
              {result.failed.map((f) => <p key={f} className="text-accent-ink">{f}</p>)}
              <Button className="mt-3" onClick={close}>Close</Button>
            </div>
          ) : (
            <div className="space-y-5 text-sm">
              <p className="text-muted">Nothing is saved yet. New products arrive as drafts, without photos. Products you already have are not changed.</p>
              {plan.ready.length > 0 && <section><h3 className="font-semibold">{plan.ready.length} to add</h3><ul className="mt-2 max-h-52 divide-y divide-line overflow-y-auto rounded-lg border border-line">{plan.ready.map((p) => <li key={p.line} className="flex flex-wrap justify-between gap-x-4 px-3 py-2"><span>{p.input.name}, {p.input.targetCountry}</span><span className="text-muted">{formatCurrency(p.input.price, p.input.currency)}{p.variants.length > 0 && `, ${p.variants.length} ${p.variants.length === 1 ? "variant" : "variants"}`}</span></li>)}</ul></section>}
              {plan.duplicates.length > 0 && <section><h3 className="font-semibold">{plan.duplicates.length} skipped, already in your list</h3><ul className="mt-2 max-h-40 space-y-1 overflow-y-auto text-muted">{plan.duplicates.map((d) => <li key={d.line}>Line {d.line}, {d.name}: {d.reason}.</li>)}</ul></section>}
              {plan.errors.length > 0 && <section><h3 className="font-semibold text-accent-ink">{plan.errors.length} {plan.errors.length === 1 ? "line" : "lines"} to correct</h3><ul className="mt-2 max-h-40 space-y-1 overflow-y-auto">{plan.errors.map((e, i) => <li key={i}>Line {e.line}: {e.message}</li>)}</ul></section>}
              {progress !== null && <Progress value={progress} />}
              <div className="flex gap-2"><Button disabled={!plan.ready.length || progress !== null} onClick={() => void run()}>{progress !== null && <Loader2 className="animate-spin" />} Add {plan.ready.length} {plan.ready.length === 1 ? "product" : "products"}</Button><Button variant="outline" disabled={progress !== null} onClick={close}>Cancel</Button></div>
            </div>
          )}
        </Dialog>
      )}
    </>
  );
}
