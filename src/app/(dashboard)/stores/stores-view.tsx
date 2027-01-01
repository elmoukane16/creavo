"use client";

import * as React from "react";
import Link from "next/link";
import { AlertTriangle, ExternalLink, Globe, Plus, Store as StoreIcon, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog } from "@/components/ui/dialog";
import { Input, Label, Select } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { suggestCurrency } from "@/lib/commerce/currency";
import { deleteStore, listOrders, listStores, saveStore } from "@/lib/commerce/repository";
import { summarizeOrders } from "@/lib/commerce/summary";
import { type Order, type Store, type StoreStatus } from "@/lib/commerce/types";
import { useList } from "@/lib/commerce/use-list";
import { countryNames, currencyLabel, currencyNote, currencyOf, currencyOptions } from "@/lib/currency";
import { productRepository } from "@/lib/products";
import { listStorefronts } from "@/lib/shop/repository";
import { formatCurrency } from "@/lib/utils";

const blank = (): Store => ({ id: crypto.randomUUID(), name: "", domain: "", platform: "", currency: "", status: "active" });

export function StoresView() {
  const { items: stores, error, refresh } = useList(listStores);
  const { items: orders } = useList(listOrders);
  const { items: shops } = useList(listStorefronts);
  const [editing, setEditing] = React.useState<Store | null>(null);
  const [toDelete, setToDelete] = React.useState<Store | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [deleteError, setDeleteError] = React.useState<string | null>(null);
  const close = React.useCallback(() => setEditing(null), []);

  async function confirmDelete() {
    if (!toDelete) return;
    setBusy(true);
    setDeleteError(null);
    try {
      await deleteStore(toDelete.id);
      setToDelete(null);
      await refresh();
    } catch (e) {
      setDeleteError(e instanceof Error ? e.message : "Could not delete the store.");
    } finally { setBusy(false); }
  }

  return (
    <>
      <PageHeader title="My Stores" description="The stores you sell through. Build an online shop for any of them." actions={<Button onClick={() => setEditing(blank())}><Plus /> Add store</Button>} />
      {error ? (
        <Card><EmptyState icon={AlertTriangle} title="Could not load your stores" description={error}><Button variant="outline" onClick={() => void refresh()}>Try again</Button></EmptyState></Card>
      ) : stores === null ? (
        <Skeleton className="h-56" />
      ) : stores.length === 0 ? (
        <Card><EmptyState icon={StoreIcon} title="No stores yet" description="Add a store to group your orders by where they came from."><Button variant="outline" onClick={() => setEditing(blank())}><Plus /> Add store</Button></EmptyState></Card>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {stores.map((s) => {
            const summary = summarizeOrders((orders ?? []).filter((o) => o.storeId === s.id));
            const link = s.domain && /^[a-z0-9.-]+(\/\S*)?$/i.test(s.domain.replace(/^https?:\/\//i, "")) ? `https://${s.domain.replace(/^https?:\/\//i, "")}` : null;
            return (
              <Card key={s.id} className="flex flex-col p-5">
                <div className="flex items-start justify-between">
                  <span className="grid size-11 place-items-center rounded-xl bg-ink text-base font-semibold text-paper">{s.name[0].toUpperCase()}</span>
                  <StatusBadge status={s.status === "active" ? "Active" : "Inactive"} />
                </div>
                <h2 className="mt-4 text-lg font-semibold tracking-tight">{s.name}</h2>
                <p className="mt-1 flex items-center gap-1.5 text-sm text-muted"><Globe className="size-3.5" />{[s.domain || "No domain", s.platform].filter(Boolean).join(" · ")}</p>
                <dl className="mt-5 grid grid-cols-2 gap-3 border-t border-line pt-4 text-sm">
                  <div><dt className="text-xs text-muted">Orders</dt><dd className="mt-0.5 font-semibold">{orders ? summary.count : "…"}</dd></div>
                  <div><dt className="text-xs text-muted">Paid revenue</dt><dd className="mt-0.5 font-semibold">{summary.revenue.length ? summary.revenue.map((r) => formatCurrency(r.total, r.currency)).join(" · ") : "—"}</dd></div>
                </dl>
                {(() => {
                  const shop = shops?.find((x) => x.storeId === s.id);
                  const open = shop?.status === "published" && s.status === "active";
                  return (
                    <div className="mt-5 flex gap-2">
                      <Button asChild size="sm" className="flex-1"><Link href={`/stores/${s.id}/shop`}><StoreIcon /> {shop ? "Edit shop" : "Build shop"}</Link></Button>
                      {open && <Button asChild variant="outline" size="sm"><a href={`/s/${shop.slug}`} target="_blank" rel="noreferrer" aria-label={`Open the online shop of ${s.name}`}><ExternalLink /> Open</a></Button>}
                    </div>
                  );
                })()}
                <div className="mt-2 flex gap-2">
                  <Button variant="outline" size="sm" className="flex-1" onClick={() => setEditing(s)}>Edit</Button>
                  {link && <Button asChild variant="ghost" size="sm"><a href={link} target="_blank" rel="noopener noreferrer" aria-label={`Visit ${s.name}`}><ExternalLink /></a></Button>}
                  <Button variant="ghost" size="sm" aria-label={`Delete ${s.name}`} onClick={() => { setDeleteError(null); setToDelete(s); }}><Trash2 /></Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}
      <Dialog open={editing !== null} title={stores?.some((s) => s.id === editing?.id) ? "Edit store" : "Add store"} onClose={close}>
        {editing && <StoreForm key={editing.id} store={editing} isNew={!stores?.some((s) => s.id === editing.id)} orders={orders ?? []} stores={stores ?? []} onSaved={async () => { close(); await refresh(); }} />}
      </Dialog>
      <ConfirmDialog
        open={toDelete !== null} title="Delete this store?" description={`${toDelete?.name} will be removed. Its orders are kept, without a store. Its online shop closes, and pages published under it are taken offline until you choose another.`}
        busy={busy} error={deleteError} onConfirm={() => void confirmDelete()} onCancel={() => setToDelete(null)}
      />
    </>
  );
}

function StoreForm({ store, isNew: startsNew, orders, stores, onSaved }: { store: Store; isNew: boolean; orders: Order[]; stores: Store[]; onSaved: () => Promise<void> }) {
  // Settled when the form opens. A new store follows the currency already in use; an existing one keeps its own.
  const [isNew] = React.useState(startsNew);
  const [chosen, setChosen] = React.useState(isNew ? null : store.currency);
  const [country, setCountry] = React.useState("");
  const [products, setProducts] = React.useState<{ currency: string }[]>([]);
  const wantsProducts = isNew && orders.length === 0;
  React.useEffect(() => {
    if (!wantsProducts) return;
    let open = true;
    // Without the products the merchant still chooses the currency, so a failure needs no message.
    productRepository.list().then((list) => { if (open) setProducts(list); }, () => {});
    return () => { open = false; };
  }, [wantsProducts]);
  const suggestion = suggestCurrency({ orders, stores, products, pages: [] }, null);
  const currency = chosen ?? (country ? currencyOf(country) : suggestion.currency);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState("");

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const text = (name: string) => String(data.get(name) ?? "").trim();
    if (!text("name")) return setError("Enter the store's name.");
    setSaving(true);
    setError("");
    try {
      await saveStore({ id: store.id, name: text("name"), domain: text("domain"), platform: text("platform"), currency: text("currency"), status: text("status") as StoreStatus });
      await onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the store.");
      setSaving(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-2">
      <div><Label htmlFor="name">Store name</Label><Input id="name" name="name" required maxLength={80} defaultValue={store.name} /></div>
      <div><Label htmlFor="domain">Domain</Label><Input id="domain" name="domain" maxLength={200} placeholder="Optional" defaultValue={store.domain} /></div>
      <div><Label htmlFor="platform">Platform</Label><Input id="platform" name="platform" maxLength={60} placeholder="YouCan, Shopify…" defaultValue={store.platform} /></div>
      {isNew && (
        <div className="sm:col-span-2"><Label htmlFor="country">Country you sell in</Label>
          <Select id="country" value={country} onChange={(e) => setCountry(e.target.value)} aria-describedby="country-hint">
            <option value="">Not chosen</option>
            {countryNames.map((c) => <option key={c}>{c}</option>)}
          </Select>
          <p id="country-hint" className="mt-1.5 text-[13px] text-muted">Only used to suggest the currency. It is not saved with the store.</p>
        </div>
      )}
      <div><Label htmlFor="currency">Currency</Label>
        <Select id="currency" name="currency" required value={currency} onChange={(e) => setChosen(e.target.value)} aria-describedby={isNew && (country || chosen === null) ? "currency-reason" : undefined}>
          {!currency && <option value="" disabled>Choose</option>}
          {currencyOptions(store.currency, currency, ...[...orders, ...stores, ...products].map((x) => x.currency)).map((c) => <option key={c} value={c}>{currencyLabel(c)}</option>)}
        </Select>
        {isNew && (country || chosen === null) && <p id="currency-reason" className="mt-1.5 text-[13px] text-muted">{country ? currencyNote({ country, currency }) : suggestion.reason}</p>}
      </div>
      <div><Label htmlFor="status">Status</Label><Select id="status" name="status" defaultValue={store.status}><option value="active">Active</option><option value="inactive">Inactive</option></Select></div>
      {error && <p role="alert" className="text-sm text-accent-ink sm:col-span-2">{error}</p>}
      <div className="sm:col-span-2"><Button type="submit" disabled={saving}>{saving ? "Saving…" : "Save store"}</Button></div>
    </form>
  );
}
