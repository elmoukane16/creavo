"use client";

import * as React from "react";
import { Check, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";
import { Notice } from "@/components/ui/notice";
import type { Order, Store } from "@/lib/commerce/types";
import { useT } from "@/lib/i18n/use-t";
import { askSheets, sheetLink } from "@/lib/sheets/client";
import { clearDraft, markDraft, saveDraft, type SheetDraft } from "@/lib/sheets/draft";
import { columnsProblem, spreadsheetId, startColumns, type Column, type SheetLanguage } from "@/lib/sheets/format";
import { sheetError, type KnownTab, type SheetConnection, type SheetTab } from "@/lib/sheets/types";
import { cn } from "@/lib/utils";
import { ColumnPicker, ColumnPreview, LanguageChoice } from "./column-picker";

const NONE = "none";
const STEPS = ["Store", "Share", "Link and tab", "Columns", "Test"];

/** Store, share, link and tab, columns, test. Changing a connection goes through the same steps, already filled in. */
export function SheetSteps({ owner, draft, connection, storeId, stores, connections, orders, onDone, onWide }: {
  owner: string; /** Where they were before the phone closed the app. */ draft?: SheetDraft | null;
  connection: SheetConnection | null; storeId?: string; stores: Store[]; connections: SheetConnection[]; orders: Order[]; onDone: () => void; /** The column lists need more room. */ onWide: (wide: boolean) => void;
}) {
  const tr = useT();
  const taken = (id: string | null) => connections.some((c) => c.storeId === id && c.id !== connection?.id);
  const [step, setStep] = React.useState(draft?.step ?? 0);
  const [store, setStore] = React.useState(() => draft ? draft.store : connection ? connection.storeId ?? NONE : storeId ?? stores.find((s) => !taken(s.id))?.id ?? (taken(null) ? "" : NONE));
  const [email, setEmail] = React.useState<string | null | undefined>(undefined);
  const [link, setLink] = React.useState(draft?.link ?? (connection ? sheetLink(connection) : ""));
  const [code, setCode] = React.useState<string | null>(draft?.code ?? null);
  const [found, setFound] = React.useState<{ title: string; tabs: SheetTab[]; known: Record<string, KnownTab> } | null>(draft?.found ?? null);
  const [tab, setTab] = React.useState(draft?.tab ?? "");
  const [columns, setColumns] = React.useState<Column[]>(draft?.columns ?? connection?.columns ?? startColumns());
  const [language, setLanguage] = React.useState<SheetLanguage>(draft?.language ?? connection?.language ?? "en");
  const [made, setMade] = React.useState<string | null>(draft?.made ?? null);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => { askSheets<{ email: string | null }>("info").then((r) => setEmail(r.email), () => setEmail(null)); }, []);
  const chosen = store === NONE ? null : store;
  const old = orders.filter((o) => o.storeId === chosen).length;
  const [firstStore] = React.useState(store);
  /** In the middle of something: a window only looked at, or whose work is over, has nothing to come back to. */
  const middle = made ? old > 0 : step > 0 || store !== firstStore || Boolean(draft);
  React.useEffect(() => {
    if (middle) saveDraft({ owner, connectionId: connection?.id ?? null, sheet: connection?.spreadsheetId ?? null, step, store, link, code, found, tab, columns, language, made, leftAt: null });
    else clearDraft();
  }, [middle, owner, connection, step, store, link, code, found, tab, columns, language, made]);
  React.useEffect(() => {
    const seen = () => markDraft(document.visibilityState === "hidden" ? Date.now() : null);
    const gone = () => markDraft(Date.now());
    document.addEventListener("visibilitychange", seen); window.addEventListener("pagehide", gone);
    return () => { document.removeEventListener("visibilitychange", seen); window.removeEventListener("pagehide", gone); clearDraft(); }; // closed, or gone to another page of STORAVID
  }, []);
  React.useEffect(() => { onWide(step === 3); }, [step, onWide]);
  /** A tab STORAVID already wrote in keeps its columns here; the "Columns" button changes them, with its warnings. */
  const fixed = connection && connection.spreadsheetId === spreadsheetId(link) && String(connection.tabId) === tab ? { columns: connection.columns, language: connection.language } : found?.known[tab];
  const others = connections.filter((c) => c.id !== connection?.id).map((c) => ({ id: c.id, name: [stores.find((s) => s.id === c.storeId)?.name ?? tr("No store"), c.title].filter(Boolean).join(" · "), columns: c.columns, language: c.language }));
  const go = (to: number) => { setError(null); setStep(to); };

  async function ask(work: () => Promise<void>) {
    setBusy(true); setError(null);
    try { await work(); } catch (e) { setError((e as Error).message); }
    setBusy(false);
  }
  const look = async () => {
    const r = await askSheets<{ title: string; tabs: SheetTab[]; known: Record<string, KnownTab> }>("verify", { link });
    setFound(r); setCode(null);
    const used = (id: number) => connections.some((c) => c.spreadsheetId === spreadsheetId(link) && c.tabId === id && c.id !== connection?.id);
    setTab(String((r.tabs.find((t) => t.id === connection?.tabId && connection.spreadsheetId === spreadsheetId(link)) ?? r.tabs.find((t) => !used(t.id)) ?? r.tabs[0])?.id ?? ""));
  };
  const next = () => ask(async () => {
    if (found) { go(3); return; }
    if (!spreadsheetId(link)) throw new Error(sheetError("bad_link"));
    if (code) { await look(); return; }
    const r = await askSheets<{ code?: string; owned?: boolean }>("start", { link });
    if (r.owned) await look(); else setCode(r.code ?? null);
  });
  const test = () => ask(async () => { setMade((await askSheets<{ id: string }>("connect", { id: connection?.id, storeId: chosen, link, tabId: Number(tab), language: fixed?.language ?? language, columns: fixed?.columns ?? columns })).id); });
  const addOld = () => ask(async () => { await askSheets("backfill", { id: made }); onDone(); });

  return (
    <div>
      <ol className="mb-6 grid grid-cols-5 gap-2" aria-label={tr("Steps")}>
        {STEPS.map((s, i) => (
          <li key={s} aria-current={i === step ? "step" : undefined} className={cn("border-t-2 pt-2 text-xs", i <= step ? "border-accent text-ink" : "border-line text-muted")}>
            <span className="font-semibold">{i + 1}</span><span className="max-sm:hidden"> · {tr(s)}</span>
          </li>
        ))}
        <li aria-hidden className="col-span-5 text-sm font-medium sm:hidden">{tr(STEPS[step])}</li>
      </ol>

      {step === 0 && (
        <div>
          <Label htmlFor="sheet-store">{tr("Which store sends its orders to this Sheet?")}</Label>
          <Select id="sheet-store" className="mt-2" value={store} onChange={(e) => setStore(e.target.value)}>
            {store === "" && <option value="">{tr("Choose a store")}</option>}
            {stores.map((s) => <option key={s.id} value={s.id} disabled={taken(s.id)}>{taken(s.id) ? tr("{name} (already connected)", { name: s.name }) : s.name}</option>)}
            <option value={NONE} disabled={taken(null)}>{taken(null) ? tr("{name} (already connected)", { name: tr("No store") }) : tr("No store")}</option>
          </Select>
          <p className="mt-2 text-sm text-muted">{tr("“No store” is for the orders that belong to none of your stores.")}</p>
        </div>
      )}

      {step === 1 && (email === null ? <Notice tone="info">{tr(sheetError("key_missing"))}</Notice> : (
        <div className="grid gap-4 text-sm">
          <ol className="grid list-decimal gap-2 pl-5">
            <li>{tr("Open your Google Sheet and press “Share” at the top right.")}</li>
            <li>{tr("Add this email address, and give it the role Editor.")}</li>
            <li>{tr("Press “Send”. Google may say the address cannot receive emails: that is normal.")}</li>
          </ol>
          <Copyable value={email ?? "…"} label={tr("STORAVID email address")} action={tr("Copy the address")} />
        </div>
      ))}

      {step === 2 && (
        <div className="grid gap-4">
          <div>
            <Label htmlFor="sheet-link">{tr("Link of your Google Sheet")}</Label>
            <Input id="sheet-link" className="mt-2" type="url" inputMode="url" placeholder="https://docs.google.com/spreadsheets/d/…" value={link} onChange={(e) => { setLink(e.target.value); setCode(null); setFound(null); }} />
          </div>
          {code && (
            <div className="grid gap-3 text-sm">
              <p>{tr("To prove this Sheet is yours, paste this code in any empty cell, then press “Check the code”. STORAVID removes it afterwards.")}</p>
              <Copyable value={code} label={tr("Your code")} action={tr("Copy the code")} />
            </div>
          )}
          {found && (
            <div>
              <Notice tone="success" className="mb-4">{tr("Sheet found: {x}", { x: found.title })}</Notice>
              <Label htmlFor="sheet-tab">{tr("Tab that receives the orders")}</Label>
              <Select id="sheet-tab" className="mt-2" value={tab} onChange={(e) => setTab(e.target.value)}>{found.tabs.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</Select>
              <p className="mt-2 text-sm text-muted">{tr("Choose an empty tab. STORAVID writes the titles itself and never writes over your data.")}</p>
            </div>
          )}
        </div>
      )}

      {step === 3 && (fixed ? (
        <div className="grid gap-4">
          <Notice tone="info">{tr("This tab already has its columns. To change them, use the “Columns” button afterwards.")}</Notice>
          <p className="text-sm">{tr("Language of the statuses")}: <strong className="font-semibold">{tr(fixed.language === "fr" ? "French" : "English")}</strong></p>
          <ColumnPreview columns={fixed.columns} language={fixed.language} />
        </div>
      ) : <ColumnPicker value={columns} onChange={setColumns} language={language} others={others}><LanguageChoice value={language} onChange={setLanguage} /></ColumnPicker>)}

      {step === 4 && (made ? (
        <div className="grid gap-4">
          <Notice tone="success">{tr("It works. New orders will arrive in this Sheet on their own.")}</Notice>
          {old > 0 && <p className="text-sm">{old === 1 ? tr("This store already has 1 order. Add it to the Sheet too?") : tr("This store already has {n} orders. Add them to the Sheet too?", { n: old })}</p>}
        </div>
      ) : (
        <p className="text-sm">{tr("STORAVID will open the tab “{x}”, write the column titles if it is empty, and check that it may write in it.", { x: found?.tabs.find((t) => String(t.id) === tab)?.name })}</p>
      ))}

      {error && <Notice tone="danger" className="mt-4">{tr(error)}</Notice>}
      <div className={step === 3 ? "mt-5 sticky -bottom-5 z-10 -mx-5 flex flex-wrap justify-end gap-2 border-t border-line bg-surface px-5 py-4 sm:-bottom-6 sm:-mx-6 sm:px-6" : "mt-6 flex flex-wrap justify-end gap-2"}>
        {step > 0 && !made && <Button variant="outline" disabled={busy} onClick={() => go(step - 1)}>{tr("Back")}</Button>}
        {step < 2 && <Button disabled={step === 0 ? !store : !email} onClick={() => go(step + 1)}>{step === 1 ? tr("It is shared") : tr("Continue")}</Button>}
        {step === 2 && <Button disabled={busy || !link.trim()} onClick={() => void next()}>{busy ? tr("Checking…") : code && !found ? tr("Check the code") : tr("Continue")}</Button>}
        {step === 3 && <Button disabled={!fixed && columnsProblem(columns) !== null} onClick={() => go(4)}>{tr("Continue")}</Button>}
        {step === 4 && !made && <Button disabled={busy} onClick={() => void test()}>{busy ? tr("Checking…") : tr("Test the connection")}</Button>}
        {made && old > 0 && <Button variant="outline" disabled={busy} onClick={onDone}>{tr("No, only new orders")}</Button>}
        {made && old > 0 && <Button disabled={busy} onClick={() => void addOld()}>{busy ? tr("Sending…") : tr("Add old orders")}</Button>}
        {made && old === 0 && <Button onClick={onDone}>{tr("Finish")}</Button>}
      </div>
    </div>
  );
}

/** Something to paste elsewhere, with a button that says when it is copied. */
function Copyable({ value, label, action }: { value: string; label: string; action: string }) {
  const tr = useT();
  const [copied, setCopied] = React.useState(false);
  const id = React.useId();
  async function copy() {
    try { await navigator.clipboard.writeText(value); setCopied(true); setTimeout(() => setCopied(false), 2500); } catch { (document.getElementById(id) as HTMLInputElement | null)?.select(); }
  }
  return (
    <div className="flex flex-col gap-2 sm:flex-row">
      <Input id={id} readOnly value={value} aria-label={label} className="font-medium" onFocus={(e) => e.target.select()} />
      <Button type="button" variant="outline" onClick={() => void copy()}>{copied ? <Check /> : <Copy />} <span aria-live="polite">{copied ? tr("Copied") : action}</span></Button>
    </div>
  );
}
