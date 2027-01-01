"use client";

import Link from "next/link";
import { Eye, MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import { useT } from "@/lib/i18n/use-t";
import { Dropdown } from "@/components/ui/dropdown";

const item = "flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-sm transition-colors hover:bg-cream/60";

export function ProductActions({ id, name, onDelete }: { id: string; name: string; onDelete: () => void }) {
  const tr = useT();
  return (
    <Dropdown
      label={tr("Actions for {name}", { name })} panelClassName="w-44"
      triggerClassName="grid size-8 place-items-center rounded-field bg-surface/90 text-ink transition-colors hover:bg-cream"
      trigger={<MoreHorizontal className="size-4" />}
    >
      {(close) => (
        <div className="py-1">
          <Link href={`/products/${id}`} role="menuitem" className={item} onClick={close}><Eye className="size-4 text-muted" /> {tr("View product")}</Link>
          <Link href={`/products/${id}/edit`} role="menuitem" className={item} onClick={close}><Pencil className="size-4 text-muted" /> {tr("Edit")}</Link>
          <button role="menuitem" className={`${item} text-danger`} onClick={() => { close(); onDelete(); }}><Trash2 className="size-4" /> {tr("Delete")}</button>
        </div>
      )}
    </Dropdown>
  );
}