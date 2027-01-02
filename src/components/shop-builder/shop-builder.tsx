"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft, Copy, ExternalLink, RefreshCw, Store as StoreIcon } from "lucide-react";
import { useT } from "@/lib/i18n/use-t";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { SegmentedFilter } from "@/components/ui/tabs";
import { listStores } from "@/lib/commerce/repository";
import type { Store } from "@/lib/commerce/types";
import { productRepository, type Product } from "@/lib/products";
import { validateFile } from "@/lib/products/images";
import { entryPrice, hiddenReason, mediaPlan, missingToPublish, newStorefront, shopErrors, type ShopEntry, type Storefront } from "@/lib/shop/builder";
import { currentUserId, mediaPaths, removePublic, resize, syncEntry, uploadPublic } from "@/lib/shop/media";
import { getStorefront, listEntries, removeEntry, saveEntries, saveStorefront } from "@/lib/shop/repository";
import type { PublicShop, ShopCard } from "@/lib/shop/types";
import { listPages } from "@/lib/storefront/repository";
import type { LandingPage } from "@/lib/storefront/types";
import { ProductsTab } from "./products-tab";
import { DesignTab, InfoTab } from "./settings-tabs";
import { ShopPreview } from "./shop-preview";
import { ThemesTab } from "./themes-tab";
import { themeOf, type ThemeId } from "@/lib/themes/registry";

type Tab = "products" | "themes" | "design" | "info";
interface Loaded { store: Store; products: Product[]; pages: LandingPage[] }

export function ShopBuilder({ storeId }: { storeId: string }) {
  const tr = useT();
  const [data, setData] = React.useState<Loaded | null | undefined>(undefined);
  const [shop, setShop] = React.useState<Storefront | null>(null);
  /** As last saved: what buyers get, and what "unsaved" is measured against. */
  const [saved, setSaved] = React.useState<Storefront | null>(null);
  const [entries, setEntries] = React.useState<ShopEntry[]>([]);
  const [tab, setTab] = React.useState<Tab>(() => (typeof window !== "undefined" && new URLSearchParams(window.location.search).get("tab") === "themes" ? "themes" : "products"));
  /** Looked at in the preview only; buyers keep what is published. */
  const [tryTheme, setTryTheme] = React.useState<ThemeId | "" | null>(null);
  const [working, setWorking] = React.useState("");
  const [error, setError] = React.useState("");
  const [notice, setNotice] = React.useState("");
  const lock = React.useRef(false);

  React.useEffect(() => {
    let open = true;
    (async () => {
      const [stores, products, pages] = await Promise.all([listStores(), productRepository.list(), listPages()]);
      const store = stores.find((s) => s.id === storeId);
      if (!store) return open && setData(null);
      let front = await getStorefront(storeId);
      if (!front) {
        front = newStorefront(store);
        // Another shop may have this name; a few letters of the store's id make the address free.
        await saveStorefront(front).catch(async () => { front = { ...front!, slug: `${front!.slug}-${storeId.slice(0, 5)}` }; await saveStorefront(front); });
      }
      const list = await listEntries({ storeId });
      if (!open) return;
      setShop(front); setSaved(front); setEntries(list); setData({ store, products, pages });
    })().catch((e: Error) => { if (open) { setError(e.message); setData(null); } });
    return () => { open = false; };
  }, [storeId]);

  const dirty = JSON.stringify(shop) !== JSON.stringify(saved);
  React.useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  if (data === undefined) return <Skeleton className="h-96" />;
  if (!data || !shop || !saved) return <Card><EmptyState icon={StoreIcon} title={tr("Store not found")} description={tr(error) || tr("It may have been deleted.")}><Button asChild variant="outline"><Link href="/stores">{tr("Back to My Stores")}</Link></Button></EmptyState></Card>;

  const { store, products, pages } = data;
  const published = saved.status === "published";
  const productOf = (e: ShopEntry) => products.find((p) => p.id === e.productId);
  const onSale = entries.filter((e) => { const p = productOf(e); return p && !hiddenReason(p, e, store.currency); });
  const outdated = published ? entries.filter((e) => { const p = productOf(e); return p && mediaPlan(e, p, !hiddenReason(p, e, store.currency)).make.length > 0; }) : [];
  const missing = missingToPublish(shop, store, onSale.length);
  const change = (patch: Partial<Storefront> | ((s: Storefront) => Partial<Storefront>)) => { setShop((s) => s && { ...s, ...(typeof patch === "function" ? patch(s) : patch) }); setNotice(""); };

  /** One task at a time, with one place for its problem. */
  async function task(label: string, work: () => Promise<string | void>) {
    if (lock.current) return;
    lock.current = true;
    setWorking(label); setError(""); setNotice("");
    try { setNotice((await work()) ?? ""); } catch (e) { setError(e instanceof Error ? e.message : "Something went wrong. Try again."); } finally { lock.current = false; setWorking(""); }
  }

  /** Copies photos one product at a time. Returns the names that failed; those products stay out of sight. */
  async function syncAll(list: ShopEntry[], open: boolean) {
    const next = [...list];
    const failed: string[] = [];
    for (const [i, e] of list.entries()) {
      const p = productOf(e);
      if (!p) continue;
      setWorking(open ? `Preparing photos, ${i + 1} of ${list.length}…` : "Removing public photos…");
      try { next[i] = await syncEntry(e, p, { published: open, currency: store.currency }); } catch { failed.push(p.name); }
    }
    setEntries(next);
    return { next, failed };
  }
  const photoProblem = (names: string[]) => `Photos could not be prepared for ${names.join(", ")}, so buyers do not see them yet. Choose “Update photos” to try again.`;

  const trimmed = (status: Storefront["status"]): Storefront => ({
    ...shop, status, slug: shop.slug.trim(), tagline: shop.tagline.trim(), about: shop.about.trim(), phone: shop.phone.trim(), whatsapp: shop.whatsapp.trim(), deliveryNote: shop.deliveryNote.trim(), returnsNote: shop.returnsNote.trim(),
  });
  async function persist(next: Storefront) {
    const problems = shopErrors(next);
    if (problems.length) throw new Error(problems[0]);
    const old = saved!;
    await saveStorefront(next);
    setShop(next); setSaved(next);
    const used = next.slides.flatMap((s) => [s.phone, s.desktop]);
    await removePublic([old.logoPath !== next.logoPath ? old.logoPath : "", old.coverPath !== next.coverPath ? old.coverPath : "", ...old.slides.flatMap((s) => [s.phone, s.desktop]).filter((x) => !used.includes(x))]).catch(() => undefined);
  }

  const save = () => task("Saving…", async () => {
    if (published && missing.length) throw new Error(missing[0]);
    await persist(trimmed(saved.status));
    return "Saved.";
  });
  const publish = () => task("Publishing…", async () => {
    const problems = [...shopErrors(trimmed("published")), ...missing];
    if (problems.length) throw new Error(problems[0]);
    const { next, failed } = await syncAll(entries, true);
    if (!next.some((e) => e.media.length)) { await syncAll(next, false); throw new Error("The photos could not be prepared, so the shop was not published. Check your connection and try again."); }
    try { await persist({ ...trimmed("published"), publishedAt: shop.publishedAt ?? new Date().toISOString() }); } catch (e) { await syncAll(next, false); throw e; }
    if (failed.length) throw new Error(`The shop is published. ${photoProblem(failed)}`);
    return "Published. Buyers can now order.";
  });
  const unpublish = () => task("Closing the shop…", async () => { await persist(trimmed("draft")); await syncAll(entries, false); return "Closed. Buyers no longer see the shop."; });
  const updatePhotos = () => task("Preparing photos…", async () => { const { failed } = await syncAll(entries, true); if (failed.length) throw new Error(photoProblem(failed)); return "Photos are up to date."; });

  const replace = (list: ShopEntry[], e: ShopEntry) => list.map((x) => (x.productId === e.productId ? e : x));
  const add = (p: Product) => task("Adding…", async () => {
    const entry: ShopEntry = { storeId, productId: p.id, visible: true, featured: false, soldOut: false, position: Math.max(0, ...entries.map((e) => e.position + 1)), media: [] };
    await saveEntries([entry]);
    setEntries([...entries, entry]);
    if (published) { try { const e = await syncEntry(entry, p, { published, currency: store.currency }); setEntries([...entries, e]); } catch { throw new Error(photoProblem([p.name])); } }
    const why = hiddenReason(p, entry, store.currency);
    return why ? `Added, but buyers do not see it. ${why}.` : `${p.name} was added.`;
  });
  const update = (e: ShopEntry, patch: Partial<ShopEntry>) => task("Saving…", async () => {
    let next = { ...e, ...patch };
    await saveEntries([next]);
    setEntries((l) => replace(l, next));
    const p = productOf(e);
    if (p && published) { try { next = await syncEntry(next, p, { published, currency: store.currency }); setEntries((l) => replace(l, next)); } catch { throw new Error(photoProblem([p.name])); } }
  });
  const move = (i: number, by: -1 | 1) => task("Saving…", async () => {
    const list = [...entries];
    [list[i], list[i + by]] = [list[i + by], list[i]];
    const next = list.map((e, position) => ({ ...e, position }));
    await saveEntries(next);
    setEntries(next);
  });
  const remove = (e: ShopEntry) => task("Removing…", async () => {
    await removeEntry(storeId, e.productId);
    setEntries((l) => l.filter((x) => x.productId !== e.productId));
    await removePublic(mediaPaths(e.media)).catch(() => undefined);
    return "Removed from the shop. The product itself is kept.";
  });
  const picture = (kind: "logo" | "cover", file: File | null) => task(file ? "Uploading…" : "Saving…", async () => {
    const key = kind === "logo" ? "logoPath" : "coverPath";
    let path = "";
    if (file) {
      const problem = validateFile(file);
      if (problem) throw new Error(problem);
      const url = URL.createObjectURL(file);
      try { path = await uploadPublic(`${await currentUserId()}/${storeId}/${kind}-${crypto.randomUUID().slice(0, 8)}`, await resize(url, kind === "logo" ? 320 : 1400)); } finally { URL.revokeObjectURL(url); }
    }
    // A picture chosen and replaced before saving is not used anywhere, so it is deleted now.
    if (shop[key] && shop[key] !== saved[key]) await removePublic([shop[key]]).catch(() => undefined);
    setShop((s) => (s ? { ...s, [key]: path } : s));
    return file ? "Uploaded. Save to use it." : "";
  });

  const slidePicture = async (file: File, side: number) => {
    const problem = validateFile(file);
    if (problem) throw new Error(problem);
    const url = URL.createObjectURL(file);
    try { return await uploadPublic(`${await currentUserId()}/${storeId}/slide-${crypto.randomUUID().slice(0, 8)}`, await resize(url, side)); } finally { URL.revokeObjectURL(url); }
  };
  /** A theme goes live by itself: other changes on screen stay unsaved. */
  const publishTheme = (theme: ThemeId | "") => task("Saving…", async () => {
    await saveStorefront({ ...saved, theme });
    setSaved({ ...saved, theme }); setShop((s) => (s ? { ...s, theme } : s)); setTryTheme(null);
    return published ? "The new design is online. Products, prices and orders did not change." : "Chosen. Buyers will see it when you publish the shop.";
  });

  const cards: ShopCard[] = onSale.map((e) => { const p = productOf(e)!; return { id: p.id, slug: p.slug, name: p.name, category: p.category, price: entryPrice(p, e, store.currency)!, edge: e.media[0]?.edge, fade: e.media[0]?.fade, compareAtPrice: p.compareAtPrice, soldOut: e.soldOut, image: p.images[0].url }; });
  const preview: PublicShop = { ...shop, theme: tryTheme ?? shop.theme, slides: shop.slides.filter((s) => !s.hidden), name: store.name, currency: store.currency, categories: [...new Set(cards.map((c) => c.category))] };
  const link = `/s/${saved.slug}`;
  const busy = working !== "";

  return (
    <>
      <Link href="/stores" className="mb-3 inline-flex items-center gap-1 text-sm text-muted hover:text-ink pointer-coarse:min-h-11"><ArrowLeft className="size-4" /> {tr("My Stores")}</Link>
      <PageHeader
        title={tr("{name}: online shop", { name: store.name })}
        description={published ? tr("Published: anyone with the link can order.") : tr("Draft: only you can see it.")}
        actions={<>
          <StatusBadge status={saved.status} />
          <Button variant="outline" disabled={busy || !dirty} onClick={() => void save()}>{tr("Save")}</Button>
          {published ? <Button variant="outline" disabled={busy} onClick={() => void unpublish()}>{tr("Close shop")}</Button> : <Button disabled={busy} onClick={() => void publish()}>{tr("Publish")}</Button>}
        </>}
      />
      <div role="status">{(working || notice) && <p className="mb-4 rounded-field bg-cream p-3 text-sm">{tr(working) || tr(notice)}</p>}</div>
      {error && <p role="alert" className="mb-4 rounded-field bg-danger-soft p-3 text-sm text-danger">{tr(error)}</p>}
      {outdated.length > 0 && !busy && <p className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-field bg-cream p-3 text-sm text-ink">{outdated.length === 1 ? tr("1 product has photos that buyers do not see yet.") : tr("{n} products have photos that buyers do not see yet.", { n: outdated.length })} <Button size="sm" variant="outline" onClick={() => void updatePhotos()}><RefreshCw /> {tr("Update photos")}</Button></p>}
      {published ? (
        <Card className="mb-6 flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="min-w-0 truncate text-sm font-medium">{window.location.origin}{link}</p>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => void navigator.clipboard.writeText(`${window.location.origin}${link}`).then(() => setNotice("Link copied."), () => setError("Could not copy the link."))}><Copy /> {tr("Copy link")}</Button>
            <Button asChild variant="outline" size="sm"><a href={link} target="_blank" rel="noreferrer"><ExternalLink /> {tr("Open")}</a></Button>
          </div>
        </Card>
      ) : missing.length > 0 && (
        <Card className="mb-6 p-5"><h2 className="text-sm font-semibold">{tr("Before you can publish")}</h2><ul className="mt-2 list-disc space-y-1 pl-5 text-sm">{missing.map((m) => <li key={m}>{tr(m)}</li>)}</ul></Card>
      )}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_420px]">
        <div className="min-w-0 space-y-4">
          <SegmentedFilter<Tab> value={tab} onChange={setTab} options={[{ value: "products", label: `Products (${entries.length})` }, { value: "themes", label: "Themes" }, { value: "design", label: "Design" }, { value: "info", label: "Information" }]} />
          {tab === "products" && <ProductsTab products={products} entries={entries} pages={pages} currency={store.currency} busy={busy} onAdd={(p) => void add(p)} onChange={(e, patch) => void update(e, patch)} onMove={(i, by) => void move(i, by)} onRemove={(e) => void remove(e)} />}
          {tab === "themes" && <ThemesTab shop={shop} live={saved.theme} trying={tryTheme} busy={busy} products={onSale.map((e) => productOf(e)!)} categories={preview.categories} onTry={setTryTheme} onPublish={(t) => void publishTheme(t)} change={change} upload={(f, side, then) => void task("Uploading…", async () => { then(await slidePicture(f, side)); return "Uploaded. Save to use it."; })} />}
          {tab === "design" && <DesignTab themed={!!themeOf(shop.theme)} shop={shop} change={change} busy={busy} onPicture={(k, f) => void picture(k, f)} />}
          {tab === "info" && <InfoTab shop={shop} change={change} currency={store.currency} />}
        </div>
        <ShopPreview shop={preview} featured={cards.filter((c) => entries.find((e) => e.productId === c.id)?.featured).slice(0, 8)} newest={[...cards].reverse().slice(0, 8)} />
      </div>
    </>
  );
}
