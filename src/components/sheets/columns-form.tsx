"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { useT } from "@/lib/i18n/use-t";
import { askSheets } from "@/lib/sheets/client";
import { columnsProblem, compareColumns, type Column, type SheetLanguage } from "@/lib/sheets/format";
import type { SheetConnection } from "@/lib/sheets/types";
import { cn } from "@/lib/utils";
import { ColumnPicker, LanguageChoice } from "./column-picker";

/** The columns of a Sheet in use: choose, read what will happen, then decide where. */
export function ColumnsForm({ connection, others, onDone, onCancel }: { connection: SheetConnection; others: { id: string; name: string; columns: Column[] }[]; onDone: (message: string) => void; onCancel: () => void }) {
  const tr = useT();
  const [columns, setColumns] = React.useState(connection.columns);
  const [language, setLanguage] = React.useState<SheetLanguage>(connection.language);
  const [asking, setAsking] = React.useState(false);
  const [how, setHow] = React.useState<"tab" | "update">("tab");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const effect = compareColumns(connection.columns, columns), sameColumns = !effect.added.length && !effect.removed.length && !effect.renamed.length && !effect.moved;
  const sameLanguage = language === connection.language, same = sameColumns && sameLanguage;
  const used = connection.lastSyncedAt !== null;

  async function save(where: "tab" | "update") {
    setBusy(true); setError(null);
    try { await askSheets("columns", { id: connection.id, columns, language, how: where }); onDone(sameColumns ? "The language of the statuses is saved. Every line of the Sheet follows." : where === "tab" ? "The new tab is ready, with its orders." : "The columns are saved."); } catch (e) { setError((e as Error).message); setBusy(false); }
  }
  const names = (list: { title: string }[]) => list.map((c) => c.title).join(", ");

  if (asking) {
    const choices = [
      ["tab", tr("New tab with the new columns"), tr("The tab “{x}” stays exactly as it is. Its orders are copied to a new tab, and the next ones go there.", { x: connection.tabName })],
      ["update", tr("Update this tab"), tr("The columns of “{x}” are rearranged and its orders are written again. Your own columns and notes stay.", { x: connection.tabName })],
    ] as const;
    return (
      <div className="grid gap-5">
        <section>
          <h3 className="text-sm font-semibold">{tr("What will change")}</h3>
          <ul className="mt-2 grid list-disc gap-1.5 pl-5 text-sm">
            {effect.added.length > 0 && <li>{tr("Added: {x}", { x: names(effect.added) })}</li>}
            {effect.removed.length > 0 && <li>{tr("Taken out: {x}. These columns are not deleted from a tab that has them, but they get no new values.", { x: names(effect.removed) })}</li>}
            {effect.renamed.map((r) => <li key={r.to}>{tr("Renamed: {x} becomes {y}", { x: r.from, y: r.to })}</li>)}
            {effect.moved && <li>{tr("The order of the columns changes.")}</li>}
            {!sameLanguage && <li>{tr(language === "fr" ? "The statuses are written in French, on every line." : "The statuses are written in English, on every line.")}</li>}
          </ul>
        </section>
        <fieldset className="grid gap-3">
          <legend className="mb-2 text-sm font-semibold">{tr("This Sheet already has orders. Where should the new columns go?")}</legend>
          {choices.map(([key, title, text]) => (
            <label key={key} className={cn("flex cursor-pointer gap-3 rounded-field border p-4", how === key ? "border-accent bg-cream" : "border-line")}>
              <input type="radio" name="how" value={key} checked={how === key} onChange={() => setHow(key)} className="mt-1 size-4 shrink-0 accent-[var(--accent)]" />
              <span><span className="block text-sm font-medium">{title} {key === "tab" && <span className="ml-1 rounded-full border border-accent px-2 py-0.5 text-xs">{tr("Recommended")}</span>}</span><span className="mt-1 block text-sm text-muted">{text}</span></span>
            </label>
          ))}
        </fieldset>
        {error && <Notice tone="danger">{tr(error)}</Notice>}
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="outline" disabled={busy} onClick={() => { setError(null); setAsking(false); }}>{tr("Back")}</Button>
          <Button disabled={busy} onClick={() => void save(how)}>{busy ? tr("Saving…") : tr("Apply")}</Button>
        </div>
      </div>
    );
  }
  return (
    <div>
      <ColumnPicker value={columns} onChange={setColumns} language={language} others={others}><LanguageChoice value={language} onChange={setLanguage} /></ColumnPicker>
      {error && <Notice tone="danger" className="mt-4">{tr(error)}</Notice>}
      <div className="mt-5 sticky -bottom-5 z-10 -mx-5 flex flex-wrap justify-end gap-2 border-t border-line bg-surface px-5 py-4 sm:-bottom-6 sm:-mx-6 sm:px-6">
        <Button variant="outline" disabled={busy} onClick={onCancel}>{tr("Cancel")}</Button>
        <Button disabled={busy || same || columnsProblem(columns) !== null} onClick={() => (used && !sameColumns ? setAsking(true) : void save("update"))}>{busy ? tr("Saving…") : tr("Save")}</Button>
      </div>
    </div>
  );
}
