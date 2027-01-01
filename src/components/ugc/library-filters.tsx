"use client";

import { useT } from "@/lib/i18n/use-t";
import { Input, Select } from "@/components/ui/input";

export const libraryStatuses = ["Draft", "Pending", "Processing", "Completed", "Failed", "Not generated"];

export function LibraryFilters({ search, onSearch, status, onStatus }: {
  search: string; onSearch: (v: string) => void; status: string; onStatus: (v: string) => void;
}) {
  const tr = useT();
  return (
    <>
      <Input type="search" aria-label={tr("Search projects by name")} placeholder={tr("Search projects…")} value={search} onChange={(e) => onSearch(e.target.value)} className="sm:w-56" />
      <Select aria-label={tr("Filter by status")} value={status} onChange={(e) => onStatus(e.target.value)} className="sm:w-44">
        <option value="all">{tr("All statuses")}</option>
        {libraryStatuses.map((s) => <option key={s} value={s}>{tr(s)}</option>)}
      </Select>
    </>
  );
}
