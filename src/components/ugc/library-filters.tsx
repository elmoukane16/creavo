"use client";

import { Input, Select } from "@/components/ui/input";

export const libraryStatuses = ["Draft", "Pending", "Processing", "Completed", "Failed", "Not generated"];

export function LibraryFilters({ search, onSearch, status, onStatus }: {
  search: string; onSearch: (v: string) => void; status: string; onStatus: (v: string) => void;
}) {
  return (
    <>
      <Input type="search" aria-label="Search projects by name" placeholder="Search projects…" value={search} onChange={(e) => onSearch(e.target.value)} className="sm:w-56" />
      <Select aria-label="Filter by status" value={status} onChange={(e) => onStatus(e.target.value)} className="sm:w-44">
        <option value="all">All statuses</option>
        {libraryStatuses.map((s) => <option key={s} value={s}>{s}</option>)}
      </Select>
    </>
  );
}
