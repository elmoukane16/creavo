"use client";

import * as React from "react";
import Link from "next/link";
import { AlertTriangle, ExternalLink, FileSpreadsheet, Globe, Plus, Store as StoreIcon, Trash2 } from "lucide-react";
import { useT } from "@/lib/i18n/use-t";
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
import { entryPrice, type ShopEntry } from "@/lib/shop/builder";
import { listEntries } from "@/lib/shop/repository";
import type { Product } from "@/lib/products";
import { deleteStore, listOrders, listStores, saveStore } from "@/lib/commerce/repository";
import { summarizeOrders } from "@/lib/commerce/summary";
import { type Order, type Store, type StoreStatus } from "@/lib/commerce/types";
import { useList } from "@/lib/commerce/use-list";
import { useRouter } from "next/navigation";
import { countryNames, currencyLabel, currencyNote, currencyOf, currencyOptions } from "@/lib/currency";
import { productRepository } from "@/lib/products";
import { listStorefronts } from "@/lib/shop/repository";
import { listConnections } from "@/lib/sheets/client";
import { formatCurrency } from "@/lib/utils";

const blank = (): Store => ({ id: crypto.randomUUID(), name: "", domain: "", platform: "", currency: "", country: "", status: "active" });

export function StoresView() {
  const tr = useT();
  const { items: stores, error, refresh } = useList(listStores);
  const { items: orders } = useList(listOrders);
  const { items: shops } = useList(listStorefronts);
  const { items: sheets } = useList(listConnections);
  const [editing, setEditing] = React.useState<Store | null>(null);
  const [toDelete, setToDelete] = React.useState<Store | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [deleteError, setDeleteError] = React.useState<string | null>(null);
  const router = useRouter();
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
      <PageHeader title={tr("My Stores")} description={tr("The stores you sell through. Build an online shop for any of them.")} actions={<Button onClick={() => setEditing(blank())}><Plus /> {tr("Add store")}</Button>} />
      {error ? (
        <Card><EmptyState icon={AlertTriangle} title={tr("Could not load your stores")} description={tr(error)}><Button variant="outline" onClick={() => void refresh()}>{tr("Try again")}</Button></EmptyState></Card>
      ) : stores === null ? (
        <Skeleton className="h-56" />
      ) : stores.length === 0 ? (
        <Card><EmptyState icon={StoreIcon} title={tr("No stores yet")} description={tr("Add a store to group your orders by where they came from.")}><Button variant="outline" onClick={() => setEditing(blank())}><Plus /> {tr("Add store")}</Button></EmptyState></Card>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {stores.map((s) => {
            const summary = summarizeOrders((orders ?? []).filter((o) => o.storeId === s.id));
            const link = s.domain && /^[a-z0-9.-]+(\/\S*)?$/i.test(s.domain.replace(/^https?:\/\//i, "")) ? `https://${s.domain.replace(/^https?:\/\//i, "")}` : null;
            return (
              <Card key={s.id} className="flex flex-col p-5">
                <div className="flex items-start justify-between">
                  <span className="grid size-11 place-items-center rounded-card bg-ink text-base font-semibold text-paper">{s.name[0].toUpperCase()}</span>
                  <StatusBadge status={s.status === "active" ? "Active" : "Inactive"} />
                </div>
                <h2 className="mt-4 text-lg font-semibold tracking-tight">{s.name}</h2>
                <p className="mt-1 flex items-center gap-1.5 text-sm text-muted"><Globe className="size-3.5" />{[s.domain || tr("No domain"), s.platform].filter(Boolean).join(" · ")}</p>
                <dl className="mt-5 grid grid-cols-2 gap-3 border-t border-line pt-4 text-sm">
                  <div><dt className="text-xs text-muted">{tr("Orders")}</dt><dd className="mt-0.5 font-semibold">{orders ? summary.count : "…"}</dd></div>
                  <div><dt className="text-xs text-muted">{tr("Paid revenue")}</dt><dd className="mt-0.5 font-semibold">{summary.revenue.length ? summary.revenue.map((r) => formatCurrency(r.total, r.currency)).join(" · ") : "—"}</dd></div>
                </dl>
                {(() => {
                  const shop = shops?.find((x) => x.storeId === s.id);
                  const open = shop?.status === "published" && s.status === "active";
                  return (
                    <div className="mt-5 flex flex-wrap gap-2">
                      <Button asChild size="sm" className="flex-1"><Link href={`/stores/${s.id}/shop`}><StoreIcon /> {shop ? tr("Edit sales site") : tr("Create sales site")}</Link></Button>
                      {open && <Button asChild variant="outline" size="sm"><a href={`/s/${shop.slug}`} target="_blank" rel="noreferrer" aria-label={tr("Open the online shop of {name}", { name: s.name })}><ExternalLink /> {tr("Open")}</a></Button>}
                    </div>
                  );
                })()}
                <Button asChild variant="outline" size="sm" className="mt-2"><Link href={`/integrations/google-sheets?store=${s.id}`}><FileSpreadsheet /> {sheets?.some((c) => c.storeId === s.id) ? tr("See its Google Sheet") : tr("Connect a Google Sheet")}</Link></Button>
                <div className="mt-2 flex gap-2">
                  <Button variant="outline" size="sm" className="flex-1" onClick={() => setEditing(s)}>{tr("Edit")}</Button>
                  {link && <Button asChild variant="ghost" size="sm"><a href={link} target="_blank" rel="noopener noreferrer" aria-label={tr("Visit {name}", { name: s.name })}><ExternalLink /></a></Button>}
                  <Button variant="ghost" size="sm" aria-label={tr("Delete {name}", { name: s.name })} onClick={() => { setDeleteError(null); setToDelete(s); }}><Trash2 /></Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}
      <Dialog open={editing !== null} title={stores?.some((s) => s.id === editing?.id) ? tr("Edit store") : tr("Add store")} onClose={close}>
        {editing && <StoreForm key={editing.id} store={editing} isNew={!stores?.some((s) => s.id === editing.id)} orders={orders ?? []} stores={stores ?? []} onSaved={async (made) => { close(); if (made) return router.push(`/stores/${editing.id}/shop?tab=themes`); await refresh(); }} />}
      </Dialog>
      <ConfirmDialog
        open={toDelete !== null} title={tr("Delete this store?")} description={tr("{x} will be removed. Its orders are kept, without a store. Its online shop closes, and pages published under it are taken offline until you choose another.", { x: toDelete?.name })}
        busy={busy} error={deleteError} onConfirm={() => void confirmDelete()} onCancel={() => setToDelete(null)}
      />
    </>
  );
}

function StoreForm({ store, isNew: startsNew, orders, stores, onSaved }: { store: Store; isNew: boolean; orders: Order[]; stores: Store[]; onSaved: (made: boolean) => Promise<void> }) {
  const tr = useT();
  // Settled when the form opens. A new store follows the currency already in use; an existing one keeps its own.
  const [isNew] = React.useState(startsNew);
  const [chosen, setChosen] = React.useState(isNew ? null : store.currency);
  const [country, setCountry] = React.useState(store.country ?? "");
  const [moving, setMoving] = React.useState(false);
  const placed = orders.filter((o) => o.storeId === store.id).length;
  /** Products that would leave the shop: none of them has a price in the new currency. */
  const [leaving, setLeaving] = React.useState<string[]>([]);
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
    // Past orders keep their currency; the merchant should know before the next ones change.
    const money = text("currency") !== store.currency;
    if (!isNew && !moving && (money || (placed > 0 && country !== (store.country ?? "")))) {
      const [list, entries] = await Promise.all([productRepository.list(), listEntries({ storeId: store.id })]).catch(() => [[], []] as [Product[], ShopEntry[]]);
      const gone = money ? entries.flatMap((e) => { const p = list.find((x) => x.id === e.productId); return p && entryPrice(p, e, store.currency) !== null && entryPrice(p, e, text("currency")) === null ? [p.name] : []; }) : [];
      if (placed > 0 || gone.length || (money && entries.length)) { setLeaving(gone); setMoving(true); return; }
    }
    setSaving(true);
    setError("");
    try {
      await saveStore({ id: store.id, name: text("name"), domain: text("domain"), platform: text("platform"), currency: text("currency"), country, status: text("status") as StoreStatus });
      await onSaved(isNew);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the store.");
      setSaving(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-2">
      <div><Label htmlFor="name">{tr("Store name")}</Label><Input id="name" name="name" required maxLength={80} defaultValue={store.name} /></div>
      <div><Label htmlFor="domain">{tr("Domain")}</Label><Input id="domain" name="domain" maxLength={200} placeholder={tr("Optional")} defaultValue={store.domain} /></div>
      <div><Label htmlFor="platform">{tr("Platform")}</Label><Input id="platform" name="platform" maxLength={60} placeholder={tr("YouCan, Shopify…")} defaultValue={store.platform} /></div>
      {(
        <div className="sm:col-span-2"><Label htmlFor="country">{tr("Country you sell in")}</Label>
          <Select id="country" value={country} onChange={(e) => { setCountry(e.target.value); setMoving(false); }} aria-describedby="country-hint">
            <option value="">{tr("Not chosen")}</option>
            {countryNames.map((c) => <option key={c} value={c}>{tr(c)}</option>)}
          </Select>
          <p id="country-hint" className="mt-1.5 text-[13px] text-muted">{tr("Sets the currency suggested, the phone code and the language offered for the shop.")}</p>
        </div>
      )}
      <div><Label htmlFor="currency">{tr("Currency")}</Label>
        <Select id="currency" name="currency" required value={currency} onChange={(e) => { setChosen(e.target.value); setMoving(false); }} aria-describedby={isNew && (country || chosen === null) ? "currency-reason" : undefined}>
          {!currency && <option value="" disabled>{tr("Choose")}</option>}
          {currencyOptions(store.currency, currency, ...[...orders, ...stores, ...products].map((x) => x.currency)).map((c) => <option key={c} value={c}>{tr(currencyLabel(c))}</option>)}
        </Select>
        {isNew && (country || chosen === null) && <p id="currency-reason" className="mt-1.5 text-[13px] text-muted">{country ? tr(currencyNote({ country, currency })) : tr(suggestion.reason)}</p>}
      </div>
      <div><Label htmlFor="status">{tr("Status")}</Label><Select id="status" name="status" defaultValue={store.status}><option value="active">{tr("Active")}</option><option value="inactive">{tr("Inactive")}</option></Select></div>
      {!isNew && country !== (store.country ?? "") && !!currencyOf(country) && currencyOf(country) !== currency && <p className="text-sm text-muted sm:col-span-2">{tr("{country} usually sells in {currency}. Choose it above if your buyers pay in it.", { country: tr(country), currency: currencyOf(country) })}</p>}
      {moving && <div role="alert" className="space-y-1.5 rounded-field bg-danger-soft p-3 text-sm text-danger sm:col-span-2">
        {placed > 0 && <p>{tr("This store already has {n} orders. They keep their price and currency.", { n: placed })}</p>}
        {leaving.length > 0 && <p>{tr("No price is converted. {n} products have no price in {currency} and leave the shop until you type one: {x}.", { n: leaving.length, currency, x: `${leaving.slice(0, 5).join(", ")}${leaving.length > 5 ? "…" : ""}` })}</p>}
        {currency !== store.currency && <p>{tr("Offers, costs and the delivery fee typed in {currency} are set aside. They come back if you return to it.", { currency: store.currency })}</p>}
        <p className="font-semibold">{tr("Save again to confirm.")}</p></div>}
      {error && <p role="alert" className="text-sm text-danger sm:col-span-2">{tr(error)}</p>}
      <div className="sm:col-span-2"><Button type="submit" disabled={saving}>{saving ? tr("Saving…") : tr("Save store")}</Button></div>
    </form>
  );
}
