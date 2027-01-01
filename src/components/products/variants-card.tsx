"use client";

import * as React from "react";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { useT } from "@/lib/i18n/use-t";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import type { Product } from "@/lib/products/types";
import { listVariants, saveVariants } from "@/lib/products/variants-repository";
import { combine, MAX_VARIANTS, readVariants, toVariantDraft, variantLabel, type Variant, type VariantDraft } from "@/lib/products/variants";
import { cn } from "@/lib/utils";

const text = (e: unknown, other: string) => (e instanceof Error ? e.message : other);
const none = { color: "", size: "", model: "" };
const FIELDS = [["color", "Colour"], ["size", "Size"], ["model", "Model"], ["sku", "SKU"], ["price", "Price"]] as const;

export function VariantsCard({ product }: { product: Product }) {
  const tr = useT();
  const [saved, setSaved] = React.useState<Variant[] | null>(null);
  const [rows, setRows] = React.useState<VariantDraft[]>([]);
  const [lists, setLists] = React.useState(none);
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [notice, setNotice] = React.useState<{ text: string; bad?: boolean } | null>(null);
  const [busy, setBusy] = React.useState(false);

  const load = React.useCallback(async () => {
    setNotice(null);
    try { const found = await listVariants(product.id); setSaved(found); setRows(found.map(toVariantDraft)); } catch (e) { setNotice({ text: text(e, "Could not load the variants."), bad: true }); }
  }, [product.id]);
  React.useEffect(() => { void load(); }, [load]);

  const changed = !!saved && JSON.stringify(saved.map(toVariantDraft)) !== JSON.stringify(rows);
  const edit = (id: string, patch: Partial<VariantDraft>) => { setRows(rows.map((r) => (r.id === id ? { ...r, ...patch } : r))); setNotice(null); };

  async function save() {
    const read = readVariants(rows);
    setErrors(read.errors);
    if (read.problem || Object.keys(read.errors).length) return setNotice({ text: read.problem ?? "Correct the variants marked below.", bad: true });
    setBusy(true);
    setNotice(null);
    try {
      await saveVariants(product.id, read.variants);
      setSaved(read.variants);
      setRows(read.variants.map(toVariantDraft));
      setNotice({ text: "Saved." });
    } catch (e) { setNotice({ text: text(e, "Could not save the variants."), bad: true }); } finally { setBusy(false); }
  }

  return (
    <Card>
      <CardHeader><CardTitle>{tr("Variants")}</CardTitle>{saved && (changed || busy) && <Button size="sm" disabled={busy} onClick={() => void save()}>{busy && <Loader2 className="animate-spin" />} {tr("Save variants")}</Button>}</CardHeader>
      <CardContent>
        <p className="text-sm text-muted">{tr("Colours, sizes or models. Buyers choose one in your online shop. Without a price, a variant costs the same as the product.")}</p>
        {notice && <p role={notice.bad ? "alert" : "status"} className={cn("mt-3 text-sm", notice.bad ? "text-danger" : "text-success")}>{tr(notice.text)}</p>}
        {!saved ? (notice ? <Button variant="outline" size="sm" className="mt-3" onClick={() => void load()}>{tr("Try again")}</Button> : <Skeleton className="mt-4 h-20" />) : (
          <>
            {rows.length > 0 && (
              <ul className="mt-5 divide-y divide-line border-y border-line">
                {rows.map((r) => (
                  <li key={r.id} className="py-4">
                    <div className="grid grid-cols-2 items-end gap-3 sm:grid-cols-3 lg:grid-cols-[repeat(5,minmax(0,1fr))_auto_auto]">
                      {FIELDS.map(([key, label]) => (
                        <FormField key={key} id={`${key}-${r.id}`} label={label}>
                          <Input id={`${key}-${r.id}`} value={r[key]} maxLength={key === "sku" ? 60 : 40} inputMode={key === "price" ? "decimal" : undefined} placeholder={key === "price" ? String(product.price) : undefined} onChange={(e) => edit(r.id, { [key]: e.target.value })} />
                        </FormField>
                      ))}
                      <label className="flex h-10 items-center gap-2 text-sm pointer-coarse:h-11"><input type="checkbox" checked={r.available} onChange={(e) => edit(r.id, { available: e.target.checked })} className="size-4 accent-[var(--color-accent)]" /> {tr("In stock")}</label>
                      <Button variant="ghost" size="icon" aria-label={tr("Remove {x}", { x: variantLabel(r) || "–" })} onClick={() => { setRows(rows.filter((x) => x.id !== r.id)); setNotice(null); }}><Trash2 /></Button>
                    </div>
                    {errors[r.id] && <p role="alert" className="mt-2 text-xs text-danger">{errors[r.id]}</p>}
                  </li>
                ))}
              </ul>
            )}
            <form className="mt-5 grid gap-3 sm:grid-cols-[repeat(3,minmax(0,1fr))_auto] sm:items-end" onSubmit={(e) => {
              e.preventDefault();
              const next = combine(rows, lists, () => crypto.randomUUID());
              if (next.length > MAX_VARIANTS) return setNotice({ text: `A product can have up to ${MAX_VARIANTS} variants.`, bad: true });
              if (next.length === rows.length) return setNotice({ text: "Enter a colour, size or model that is not in the list yet.", bad: true });
              setRows(next); setLists(none); setNotice(null);
            }}>
              <FormField id="v-colors" label={tr("Colours")}><Input id="v-colors" value={lists.color} placeholder={tr("Red, Blue")} onChange={(e) => setLists({ ...lists, color: e.target.value })} /></FormField>
              <FormField id="v-sizes" label={tr("Sizes")}><Input id="v-sizes" value={lists.size} placeholder="S, M, L" onChange={(e) => setLists({ ...lists, size: e.target.value })} /></FormField>
              <FormField id="v-models" label={tr("Models")}><Input id="v-models" value={lists.model} onChange={(e) => setLists({ ...lists, model: e.target.value })} /></FormField>
              <Button type="submit" variant="outline"><Plus /> {tr("Add")}</Button>
            </form>
          </>
        )}
      </CardContent>
    </Card>
  );
}
