"use client";

import Link from "next/link";
import { Eye, MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import { Dropdown } from "@/components/ui/dropdown";

const item = "flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-sm transition-colors hover:bg-cream/60";

export function ProductActions({ id, name, onDelete }: { id: string; name: string; onDelete: () => void }) {
  return (
    <Dropdown
      label={`Actions for ${name}`} panelClassName="w-44"
      triggerClassName="grid size-8 place-items-center rounded-lg bg-surface/90 text-ink transition-colors hover:bg-cream"
      trigger={<MoreHorizontal className="size-4" />}
    >
      {(close) => (
        <div className="py-1">
          <Link href={`/products/${id}`} role="menuitem" className={item} onClick={close}><Eye className="size-4 text-muted" /> View product</Link>
          <Link href={`/products/${id}/edit`} role="menuitem" className={item} onClick={close}><Pencil className="size-4 text-muted" /> Edit</Link>
          <button role="menuitem" className={`${item} text-accent-ink`} onClick={() => { close(); onDelete(); }}><Trash2 className="size-4" /> Delete</button>
        </div>
      )}
    </Dropdown>
  );
}