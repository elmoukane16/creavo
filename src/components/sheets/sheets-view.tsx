"use client";

import * as React from "react";
import { AlertTriangle, Columns3, ExternalLink, FileSpreadsheet, Pause, Pencil, Play, Plug, Plus, RefreshCw, Unplug } from "lucide-react";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog } from "@/components/ui/dialog";
import { Notice } from "@/components/ui/notice";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { listOrders, listStores } from "@/lib/commerce/repository";
import { useList } from "@/lib/commerce/use-list";
import { useT } from "@/lib/i18n/use-t";
import { useLanguage } from "@/lib/language";
import { accountId, askSheets, listConnections, listWaiting, sheetLink } from "@/lib/sheets/client";
import { clearDraft, draftFits, readDraft, type SheetDraft } from "@/lib/sheets/draft";
import { sheetError, type SheetConnection } from "@/lib/sheets/types";
import { ColumnsForm } from "./columns-form";
import { SheetSteps } from "./sheet-steps";

type Shown = { kind: "steps"; connection: SheetConnection | null; storeId?: string; draft?: SheetDraft } | { kind: "columns" | "leave"; connection: SheetConnection };
const STATE = { connected: "Connected", error: "Error", paused: "On pause" } as const;

export function SheetsView() {
  const tr = useT();
  const language = useLanguage();
  const { items: connections, error, refresh } = useList(listConnections);
  const { items: waiting, refresh: refreshWaiting } = useList(listWaiting);
  const { items: stores } = useList(listStores);
  const { items: orders } = useList(listOrders);
  /** The one window on screen: the steps, the columns, or the question before disconnecting. Never two. */
  const [shown, setShown] = React.useState<Shown | null>(null);
  const open = shown?.kind === "steps" ? shown : null, choosing = shown?.kind === "columns" ? shown.connection : null, leaving = shown?.kind === "leave" ? shown.connection : null;
  const [owner, setOwner] = React.useState<string | null>(null);
  React.useEffect(() => { void accountId().then(setOwner); }, []);
  const [wide, setWide] = React.useState(false);
  const closeWindow = React.useCallback(() => setShown(null), []);
  const [busy, setBusy] = React.useState<string | null>(null);
  const [said, setSaid] = React.useState<{ tone: "success" | "danger" | "info"; text: string } | null>(null);
  const reload = React.useCallback(async () => { await Promise.all([refresh(), refreshWaiting()]); }, [refresh, refreshWaiting]);
  const close = React.useCallback(() => { clearDraft(); setShown(null); void reload(); }, [reload]);

  // "Connect a Google Sheet" on a store's card leads here with that store already chosen.
  const asked = React.useRef(false);
  React.useEffect(() => {
    if (asked.current || !connections || !stores || !orders || !owner) return;
    asked.current = true;
    /** A window the merchant opened meanwhile stays. */
    const show = (next: Shown) => setShown((now) => now ?? next);
    const storeId = new URLSearchParams(window.location.search).get("store");
    // STORAVID was left in the middle, for example to paste the code: the same window again, for the same account and Sheet only.
    const draft = readDraft();
    if (draft && draftFits(draft, owner, connections, storeId)) {
      window.history.replaceState(null, "", window.location.pathname);
      show({ kind: "steps", connection: connections.find((c) => c.id === draft.connectionId) ?? null, draft }); return;
    }
    clearDraft();
    if (!storeId || !stores.some((s) => s.id === storeId)) return;
    window.history.replaceState(null, "", window.location.pathname);
    const known = connections.find((c) => c.storeId === storeId);
    if (!known) show({ kind: "steps", connection: null, storeId });
  }, [connections, stores, orders, owner]);

  // While orders are on their way, the list follows them.
  const moving = (waiting?.length ?? 0) > 0;
  React.useEffect(() => {
    if (!moving) return;
    const timer = setInterval(() => { if (document.visibilityState === "visible") void reload(); }, 15_000);
    return () => clearInterval(timer);
  }, [moving, reload]);

  async function run(c: SheetConnection, action: string, done: string, tone: "success" | "info" = "success") {
    setBusy(`${c.id} ${action}`); setSaid(null);
    try { await askSheets(action, { id: c.id }); setSaid({ tone, text: done }); } catch (e) { setSaid({ tone: "danger", text: (e as Error).message }); }
    await reload(); setBusy(null);
  }

  const storeName = (c: SheetConnection) => (c.storeId ? stores?.find((s) => s.id === c.storeId)?.name ?? "…" : tr("No store"));
  const when = (at: string | null) => (at ? new Intl.DateTimeFormat(language, { dateStyle: "medium", timeStyle: "short" }).format(new Date(at)) : tr("Never"));
  const add = <Button disabled={!stores || !orders || !owner} onClick={() => { setSaid(null); setShown({ kind: "steps", connection: null }); }}><Plus /> {tr("Add a Sheet")}</Button>;

  return (
    <>
      <Breadcrumbs items={[{ label: "Integrations" }, { label: "Google Sheets" }]} />
      <PageHeader title="Google Sheets" description="Each store can send its orders to its own Google Sheet. New orders and status changes arrive on their own." actions={connections?.length ? add : undefined} />
      {said && <Notice tone={said.tone} className="mb-5">{tr(said.text)}</Notice>}
      {error ? (
        <Card><EmptyState icon={AlertTriangle} title={tr("Could not load your Google Sheets.")} description={tr(error)}><Button variant="outline" onClick={() => void reload()}>{tr("Try again")}</Button></EmptyState></Card>
      ) : connections === null ? (
        <Skeleton className="h-56" />
      ) : connections.length === 0 ? (
        <Card><EmptyState icon={FileSpreadsheet} title={tr("No Google Sheet connected")} description={tr("Connect a Sheet to follow your orders with your team or your delivery partner.")}>{add}</EmptyState></Card>
      ) : (
        <ul className="grid gap-4">
          {connections.map((c) => {
            const mine = (waiting ?? []).filter((j) => j.connectionId === c.id), stuck = mine.filter((j) => j.tries > 0).length;
            const working = busy?.startsWith(c.id);
            return (
              <li key={c.id}>
                <Card className="p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className="truncate text-lg font-semibold tracking-tight">{storeName(c)}</h2>
                      <p className="mt-1 flex min-w-0 items-center gap-1.5 text-sm text-muted"><FileSpreadsheet aria-hidden className="size-4 shrink-0" /><span className="truncate">{c.title}</span></p>
                    </div>
                    <StatusBadge status={STATE[c.state]} />
                  </div>
                  <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-line pt-4 text-sm sm:grid-cols-3">
                    <div className="min-w-0"><dt className="text-xs text-muted">{tr("Tab")}</dt><dd className="mt-0.5 truncate font-medium">{c.tabName}</dd></div>
                    <div><dt className="text-xs text-muted">{tr("Last sync")}</dt><dd className="mt-0.5 font-medium">{when(c.lastSyncedAt)}</dd></div>
                    <div><dt className="text-xs text-muted">{tr("Orders waiting")}</dt><dd className="mt-0.5 font-medium">{waiting ? mine.length : "…"}</dd></div>
                  </dl>
                  {c.state === "error" && <Notice tone="danger" className="mt-4">{tr(sheetError(c.error))}</Notice>}
                  <div className="mt-4 flex flex-wrap gap-2">
                    <Button asChild variant="outline" size="sm"><a href={sheetLink(c)} target="_blank" rel="noopener noreferrer"><ExternalLink /> {tr("Open")}</a></Button>
                    <Button variant="outline" size="sm" disabled={working} onClick={() => void run(c, "test", "The connection works.")}><Plug /> {tr("Test")}</Button>
                    {stuck > 0 && c.state !== "paused" && <Button variant="outline" size="sm" disabled={working} onClick={() => void run(c, "retry", "The waiting orders were sent.")}><RefreshCw /> {tr("Resend failures ({n})", { n: stuck })}</Button>}
                    {c.state === "paused"
                      ? <Button variant="outline" size="sm" disabled={working} onClick={() => void run(c, "resume", "Orders are sent again.")}><Play /> {tr("Resume")}</Button>
                      : <Button variant="outline" size="sm" disabled={working} onClick={() => void run(c, "pause", "Sending is on pause. New orders wait, and go when you resume.", "info")}><Pause /> {tr("Pause")}</Button>}
                    <Button variant="outline" size="sm" disabled={working} onClick={() => { setSaid(null); setShown({ kind: "columns", connection: c }); }}><Columns3 /> {tr("Columns")}</Button>
                    <Button variant="outline" size="sm" disabled={working} onClick={() => { setSaid(null); setShown({ kind: "steps", connection: c }); }}><Pencil /> {tr("Edit")}</Button>
                    <Button variant="ghost" size="sm" disabled={working} onClick={() => { setSaid(null); setShown({ kind: "leave", connection: c }); }}><Unplug /> {tr("Disconnect")}</Button>
                  </div>
                </Card>
              </li>
            );
          })}
        </ul>
      )}
      <Dialog open={open !== null} sheet wide={wide} title={open?.connection ? tr("Edit this connection") : tr("Add a Sheet")} onClose={close}>
        {open && owner && <SheetSteps key={open.connection?.id ?? "new"} owner={owner} draft={open.draft} connection={open.connection} storeId={open.storeId} stores={stores ?? []} connections={connections ?? []} orders={orders ?? []} onDone={close} onWide={setWide} />}
      </Dialog>
      <Dialog open={choosing !== null} sheet wide title={tr("Columns of “{x}”", { x: choosing?.title })} onClose={closeWindow}>
        {choosing && <ColumnsForm key={choosing.id} connection={choosing} onCancel={closeWindow} onDone={(text) => { setShown(null); setSaid({ tone: "success", text }); void reload(); }}
          others={(connections ?? []).filter((c) => c.id !== choosing.id).map((c) => ({ id: c.id, name: `${storeName(c)} · ${c.title}`, columns: c.columns }))} />}
      </Dialog>
      <ConfirmDialog
        open={leaving !== null} title={tr("Disconnect this Sheet?")} confirmLabel="Disconnect"
        description={tr("New orders will no longer go to “{x}”. The Sheet and its lines are not deleted.", { x: leaving?.title })} busy={busy !== null}
        onCancel={closeWindow} onConfirm={() => { const c = leaving!; void run(c, "disconnect", "The Sheet is disconnected. Its lines are still there.").then(closeWindow); }}
      />
    </>
  );
}
