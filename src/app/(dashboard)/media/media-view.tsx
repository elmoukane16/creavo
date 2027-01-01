"use client";

import * as React from "react";
import { AlertTriangle, Download, Images, Loader2, Search, Trash2, Upload } from "lucide-react";
import { useT } from "@/lib/i18n/use-t";
import { MediaGrid } from "@/components/media/media-grid";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog } from "@/components/ui/dialog";
import { FormField } from "@/components/ui/form-field";
import { Input, Select } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { useList } from "@/lib/commerce/use-list";
import { deleteMedia, downloadUrl, listMedia, mediaUrl, updateMedia, uploadMedia } from "@/lib/media/repository";
import { ACCEPT, filterMedia, folderName, foldersOf, MAX_TOTAL, noFilter, sizeText, spaceUsed, type MediaFilter } from "@/lib/media/rules";
import { ORIGINS, type MediaItem } from "@/lib/media/types";
import { useProducts } from "@/lib/products/use-products";
import type { Product } from "@/lib/products/types";
import { cn, formatDate } from "@/lib/utils";

const text = (e: unknown, other: string) => (e instanceof Error ? e.message : other);

function Details({ item, folders, products, onClose, onSaved, onDelete }: {
  item: MediaItem; folders: string[]; products: Product[]; onClose: () => void; onSaved: () => Promise<void>; onDelete: () => void;
}) {
  const tr = useT();
  const [name, setName] = React.useState(item.name);
  const [folder, setFolder] = React.useState(item.folder);
  const [productId, setProductId] = React.useState(item.productId ?? "");
  const [url, setUrl] = React.useState<string | null>(null);
  const [problem, setProblem] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  React.useEffect(() => {
    let live = true;
    mediaUrl(item).then((u) => live && setUrl(u), (e) => live && setProblem(text(e, "Could not open the file.")));
    return () => { live = false; };
  }, [item]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return setProblem("Enter a name.");
    setBusy(true);
    setProblem(null);
    try {
      await updateMedia(item.id, { name: name.trim(), folder: folderName(folder, folders), productId: productId || null });
      await onSaved();
      onClose();
    } catch (e) { setProblem(text(e, "Could not save the change.")); setBusy(false); }
  }
  async function download() {
    setProblem(null);
    try {
      const a = document.createElement("a");
      a.href = await downloadUrl(item);
      a.click();
    } catch (e) { setProblem(text(e, "Could not download the file.")); }
  }

  const facts = [tr(ORIGINS.find((o) => o.id === item.origin)!.label), sizeText(item.sizeBytes), item.width && `${item.width} × ${item.height}`, item.seconds !== null && tr("{n} seconds", { n: item.seconds }), tr("added {date}", { date: formatDate(item.createdAt) })].filter(Boolean);
  return (
    <Dialog open title={item.name} onClose={onClose}>
      <div className="grid max-h-[45dvh] min-h-40 place-items-center overflow-hidden rounded-field bg-cream">
        {!url ? (problem ? null : <Loader2 className="size-6 animate-spin text-muted" aria-label={tr("Loading")} />)
          : item.kind === "video" ? <video src={url} controls playsInline className="max-h-[45dvh] w-full" onError={() => setProblem("This browser cannot play the video. You can still download it.")} />
          : <img src={url} alt={item.name} className="max-h-[45dvh] object-contain" />}
      </div>
      <p className="mt-3 text-xs text-muted">{facts.join(", ")}</p>
      <form onSubmit={save} className="mt-4 grid gap-4 sm:grid-cols-2">
        <FormField id="media-name" label={tr("Name")} className="sm:col-span-2"><Input id="media-name" value={name} maxLength={160} onChange={(e) => setName(e.target.value)} /></FormField>
        <FormField id="media-folder" label={tr("Folder")}><Input id="media-folder" list="media-folders" value={folder} maxLength={60} placeholder={tr("Type a new one or choose")} onChange={(e) => setFolder(e.target.value)} /></FormField>
        <datalist id="media-folders">{folders.map((f) => <option key={f} value={f} />)}</datalist>
        <FormField id="media-product" label={tr("Product")}>
          <Select id="media-product" value={productId} onChange={(e) => setProductId(e.target.value)}><option value="">{tr("No product")}</option>{products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select>
        </FormField>
        {problem && <p role="alert" className="text-sm text-danger sm:col-span-2">{tr(problem)}</p>}
        <div className="flex flex-wrap gap-2 sm:col-span-2">
          <Button type="submit" disabled={busy}>{busy && <Loader2 className="animate-spin" />} {tr("Save")}</Button>
          <Button type="button" variant="outline" onClick={() => void download()}><Download /> {tr("Download")}</Button>
          <Button type="button" variant="ghost" onClick={onDelete}><Trash2 /> {tr("Delete")}</Button>
        </div>
      </form>
    </Dialog>
  );
}

export function MediaView() {
  const tr = useT();
  const { items, error, refresh } = useList(listMedia);
  const { products } = useProducts();
  const [filter, setFilter] = React.useState<MediaFilter>(noFilter);
  const [open, setOpen] = React.useState<MediaItem | null>(null);
  const [toDelete, setToDelete] = React.useState<MediaItem | null>(null);
  const [deleting, setDeleting] = React.useState<{ busy?: boolean; error?: string }>({});
  const [uploading, setUploading] = React.useState<{ done: number; of: number } | null>(null);
  const [report, setReport] = React.useState<{ added: number; notes: string[] } | null>(null);
  const [dragging, setDragging] = React.useState(false);
  const input = React.useRef<HTMLInputElement>(null);

  const list = products ?? [];
  const folders = foldersOf(items ?? []);
  const rows = items && filterMedia(items, filter, (id) => list.find((p) => p.id === id)?.name ?? "");
  const used = spaceUsed(items ?? []);
  const set = (patch: Partial<MediaFilter>) => setFilter({ ...filter, ...patch });

  async function add(chosen: FileList | null) {
    const files = [...(chosen ?? [])];
    if (!files.length || uploading) return;
    setReport(null);
    const notes: string[] = [];
    let added = 0;
    // One at a time: phones on a slow connection finish more files this way. New files join the folder and product in view.
    for (const [i, file] of files.entries()) {
      setUploading({ done: i, of: files.length });
      try {
        const { duplicate, item } = await uploadMedia(file, { folder: filter.folder === "-" ? "" : filter.folder, productId: filter.productId || null });
        if (duplicate) notes.push(`${file.name}: already in your library${item.name === file.name ? "" : ` as “${item.name}”`}.`); else added++;
      } catch (e) { notes.push(text(e, `${file.name}: upload failed.`)); }
    }
    setUploading(null);
    setReport({ added, notes });
    if (input.current) input.current.value = "";
    await refresh();
  }
  async function confirmDelete() {
    setDeleting({ busy: true });
    try {
      await deleteMedia(toDelete!);
      setToDelete(null);
      setOpen(null);
      setDeleting({});
      await refresh();
    } catch (e) { setDeleting({ error: text(e, "Could not delete the file.") }); }
  }

  return (
    <div onDragOver={(e) => { e.preventDefault(); setDragging(true); }} onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragging(false); }}
      onDrop={(e) => { e.preventDefault(); setDragging(false); void add(e.dataTransfer.files); }}>
      <PageHeader title={tr("Media Library")} description={tr("Your images and videos in one place, ready to use in products and ads.")}
        actions={<Button disabled={!!uploading || !items} onClick={() => input.current?.click()}><Upload /> {tr("Add files")}</Button>} />
      <input ref={input} type="file" multiple accept={ACCEPT} className="sr-only" tabIndex={-1} aria-label={tr("Files to add")} onChange={(e) => void add(e.target.files)} />
      {uploading && <div className="mb-4" role="status"><p className="mb-2 text-sm">{tr("Adding file {x} of {of}", { x: uploading.done + 1, of: uploading.of })}</p><Progress value={(uploading.done / uploading.of) * 100} /></div>}
      {report && <div role="status" className="mb-4 text-sm"><p className="text-muted">{report.added === 1 ? tr("1 file added.") : tr("{n} files added.", { n: report.added })}</p>{report.notes.map((n) => <p key={n} className="text-accent-ink">{tr(n)}</p>)}</div>}

      {error ? (
        <Card><EmptyState icon={AlertTriangle} title={tr("Could not load your media")} description={tr(error)}><Button variant="outline" onClick={() => void refresh()}>{tr("Try again")}</Button></EmptyState></Card>
      ) : !rows ? <Skeleton className="h-64" /> : (
        <Card className={cn(dragging && "border-accent ring-2 ring-accent")}>
          {items.length === 0 ? (
            <EmptyState icon={Images} title={tr("Nothing here yet")} description={tr("Drop files here or use Add files. Images up to 8 MB and videos up to 25 MB.")} />
          ) : (
            <>
              <div className="grid gap-3 border-b border-line p-4 sm:grid-cols-2 lg:grid-cols-[minmax(12rem,1fr)_repeat(4,minmax(0,10rem))]">
                <div className="relative sm:col-span-2 lg:col-span-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
                  <Input value={filter.q} onChange={(e) => set({ q: e.target.value })} placeholder={tr("Search name, folder or product")} aria-label={tr("Search media")} className="pl-9" />
                </div>
                <Select aria-label={tr("Type")} value={filter.kind} onChange={(e) => set({ kind: e.target.value })}><option value="">{tr("All types")}</option><option value="image">{tr("Images")}</option><option value="video">{tr("Videos")}</option></Select>
                <Select aria-label={tr("Folder")} value={filter.folder} onChange={(e) => set({ folder: e.target.value })}><option value="">{tr("All folders")}</option><option value="-">{tr("No folder")}</option>{folders.map((f) => <option key={f}>{f}</option>)}</Select>
                <Select aria-label={tr("Product")} value={filter.productId} onChange={(e) => set({ productId: e.target.value })}><option value="">{tr("All products")}</option>{list.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select>
                <Select aria-label={tr("Made with")} value={filter.origin} onChange={(e) => set({ origin: e.target.value })}><option value="">{tr("Any source")}</option>{ORIGINS.map((o) => <option key={o.id} value={o.id}>{tr(o.label)}</option>)}</Select>
              </div>
              {rows.length ? <div className="p-4"><MediaGrid items={rows} onOpen={setOpen} /></div> : <EmptyState icon={Images} title={tr("Nothing matches")} description={tr("Try another search or filter.")} />}
              <p className="border-t border-line px-4 py-3 text-xs text-muted">{items.length === 1 ? tr("1 file") : tr("{n} files", { n: items.length })}, {tr("{used} of {total} used", { used: sizeText(used), total: sizeText(MAX_TOTAL) })}</p>
            </>
          )}
        </Card>
      )}
      {open && !toDelete && <Details key={open.id} item={open} folders={folders} products={list} onClose={() => setOpen(null)} onSaved={refresh} onDelete={() => setToDelete(open)} />}
      <ConfirmDialog open={!!toDelete} title={tr("Delete this file?")} description={<>{tr("“{x}” will be deleted for good. Products and pages that used it keep their own copy.", { x: toDelete?.name })}</>} busy={deleting.busy} error={deleting.error} onConfirm={() => void confirmDelete()} onCancel={() => { setToDelete(null); setDeleting({}); }} />
    </div>
  );
}
