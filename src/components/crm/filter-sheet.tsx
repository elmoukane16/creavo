"use client";

import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { FormField } from "@/components/ui/form-field";
import { Select } from "@/components/ui/input";
import { SEGMENTS, SORTS, type CustomerSort, type Segment } from "@/lib/crm/summary";
import { cn } from "@/lib/utils";
import { useCrm } from "./use-crm";

export interface CustomerFilter { segment: Segment; tag: string; sort: CustomerSort }
export const NO_FILTER: CustomerFilter = { segment: "all", tag: "", sort: "recent" };

export function FilterSheet({ open, onClose, filter, onChange, tags, count }: { open: boolean; onClose: () => void; filter: CustomerFilter; onChange: (f: CustomerFilter) => void; tags: string[]; count: number }) {
  const { t } = useCrm();
  return (
    <Dialog sheet open={open} title={t.filters} onClose={onClose} closeLabel={t.form.close}>
      <div className="space-y-5">
        <fieldset>
          <legend className="mb-2 text-sm font-medium">{t.group}</legend>
          <div className="flex flex-wrap gap-2">
            {SEGMENTS.map((s) => <button key={s.id} type="button" aria-pressed={filter.segment === s.id} onClick={() => onChange({ ...filter, segment: s.id })} className={cn("min-h-11 rounded-field border px-3.5 text-sm font-medium", filter.segment === s.id ? "border-accent bg-accent text-on-accent" : "border-line")}>{t.segments[s.id]}</button>)}
          </div>
        </fieldset>
        {tags.length > 0 && <FormField id="filter-tag" label={t.tag}><Select id="filter-tag" value={filter.tag} onChange={(e) => onChange({ ...filter, tag: e.target.value })}><option value="">{t.anyTag}</option>{tags.map((x) => <option key={x}>{x}</option>)}</Select></FormField>}
        <FormField id="filter-sort" label={t.sortBy}><Select id="filter-sort" value={filter.sort} onChange={(e) => onChange({ ...filter, sort: e.target.value as CustomerSort })}>{SORTS.map((s) => <option key={s} value={s}>{t.sorts[s]}</option>)}</Select></FormField>
        <div className="grid grid-cols-2 gap-2">
          <Button type="button" variant="outline" size="lg" className="h-12 px-3" onClick={() => onChange(NO_FILTER)}>{t.clear}</Button>
          <Button type="button" size="lg" className="h-12 px-3" onClick={onClose}>{t.show(count)}</Button>
        </div>
      </div>
    </Dialog>
  );
}
