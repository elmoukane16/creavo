"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { LayoutGrid, Package, Search, ShoppingBag, type LucideIcon } from "lucide-react";
import { useT, type Translate } from "@/lib/i18n/use-t";
import { Input } from "@/components/ui/input";
import { allNavItems } from "@/config/nav";
import { listOrders } from "@/lib/commerce/repository";
import type { Order } from "@/lib/commerce/types";
import { productRepository } from "@/lib/products";
import type { Product } from "@/lib/products/types";
import { cn } from "@/lib/utils";

interface Result { id: string; group: "Pages" | "Products" | "Orders"; label: string; hint: string; href: string; icon: LucideIcon }

function search(q: string, products: Product[], orders: Order[], tr: Translate): Result[] {
  const has = (...v: string[]) => v.join(" ").toLowerCase().includes(q);
  const pages = allNavItems.filter((n) => has(tr(n.label), tr(n.description), n.label)).slice(0, 4)
    .map((n): Result => ({ id: `page-${n.href}`, group: "Pages", label: tr(n.label), hint: tr(n.description), href: n.href, icon: LayoutGrid }));
  const found = products.filter((p) => has(p.name, p.category)).slice(0, 4)
    .map((p): Result => ({ id: p.id, group: "Products", label: p.name, hint: p.category, href: `/products/${p.id}`, icon: Package }));
  const sales = orders.filter((o) => has(o.reference, o.customerName, o.customerContact)).slice(0, 4)
    .map((o): Result => ({ id: o.id, group: "Orders", label: [o.reference, o.customerName].filter(Boolean).join(" · "), hint: o.status, href: `/orders?q=${encodeURIComponent(o.reference || o.customerName)}`, icon: ShoppingBag }));
  return [...pages, ...found, ...sales];
}

/** Workspace search across pages, saved products and recorded orders. */
export function GlobalSearch({ autoFocus, onNavigate }: { autoFocus?: boolean; onNavigate?: () => void }) {
  const tr = useT();
  const router = useRouter();
  const id = React.useId();
  const [text, setText] = React.useState("");
  const [open, setOpen] = React.useState(false);
  const [active, setActive] = React.useState(0);
  const [products, setProducts] = React.useState<Product[]>([]);
  const [orders, setOrders] = React.useState<Order[]>([]);
  const q = text.trim().toLowerCase();
  const results = q ? search(q, products, orders, tr) : [];
  const show = open && q.length > 0;

  function load() {
    setOpen(true);
    productRepository.list().then(setProducts).catch(() => setProducts([]));
    listOrders().then(setOrders).catch(() => setOrders([]));
  }
  function go(r: Result) {
    setText("");
    setOpen(false);
    router.push(r.href);
    onNavigate?.();
  }
  function onKey(e: React.KeyboardEvent) {
    if (e.key === "Escape") { setOpen(false); setText(""); onNavigate?.(); }
    if (!results.length) return;
    if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => (a + 1) % results.length); }
    if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => (a - 1 + results.length) % results.length); }
    if (e.key === "Enter") { e.preventDefault(); go(results[Math.min(active, results.length - 1)]); }
  }

  return (
    <div className="relative w-full" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
      <Input
        value={text} autoFocus={autoFocus} placeholder={tr("Search products, orders, pages…")} className="pl-9" aria-label={tr("Search")}
        role="combobox" aria-expanded={show} aria-controls={id} aria-autocomplete="list"
        onFocus={load} onChange={(e) => { if (!q) load(); setText(e.target.value); setActive(0); setOpen(true); }} onKeyDown={onKey}
      />
      {show && (
        <div id={id} role="listbox" className="absolute inset-x-0 top-full z-50 mt-2 max-h-96 overflow-y-auto rounded-card border border-line bg-raised py-1 shadow-lg">
          {results.length === 0 && <p className="px-4 py-6 text-center text-sm text-muted">{tr("No matches for “{text}”.", { text })}</p>}
          {results.map((r, i) => (
            <React.Fragment key={r.id}>
              {results[i - 1]?.group !== r.group && (
                <p className="flex items-center gap-2 px-4 pb-1 pt-3 text-[11px] font-medium uppercase tracking-wider text-muted">{tr(r.group)}</p>
              )}
              <button
                type="button" role="option" aria-selected={i === active} onMouseDown={(e) => e.preventDefault()} onMouseEnter={() => setActive(i)} onClick={() => go(r)}
                className={cn("flex w-full items-center gap-3 px-4 py-2 text-left", i === active && "bg-cream/70")}
              >
                <r.icon className="size-4 shrink-0 text-muted" />
                <span className="min-w-0"><span className="block truncate text-sm font-medium">{r.label}</span><span className="block truncate text-xs text-muted">{tr(r.hint)}</span></span>
              </button>
            </React.Fragment>
          ))}
        </div>
      )}
    </div>
  );
}