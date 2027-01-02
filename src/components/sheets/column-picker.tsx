"use client";

import * as React from "react";
import { ArrowDown, ArrowUp, GripVertical, Minus, Plus, RotateCcw, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";
import { Notice } from "@/components/ui/notice";
import { useT } from "@/lib/i18n/use-t";
import { cleanTitle, columnsProblem, fieldOf, FIELDS, IMPORTANT, MAX_TITLE, orderRow, startColumns, type Column, type FieldKey, type SheetLanguage, type SheetOrder } from "@/lib/sheets/format";
import { sheetError } from "@/lib/sheets/types";
import { translate } from "@/lib/i18n/translate";
import { cn } from "@/lib/utils";

/** 0 is A, 25 is Z, 26 is AA. */
const letter = (i: number): string => (i > 25 ? letter(Math.floor(i / 26) - 1) : "") + String.fromCharCode(65 + (i % 26));
const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

const TABS = [["in", "In the Sheet ({n})"], ["out", "Available ({n})"]] as const;

const SAMPLE: SheetOrder = {
  createdAt: "2027-01-15T10:30:00Z", name: "Awa Diop", phone: "77 123 45 67", email: "awa@exemple.com", city: "Dakar", address: "Rue 10, Médina", country: "Senegal",
  items: [{ name: "Lampe solaire", sku: "LMP-01", variant: "Noir", quantity: 2, price: 12500 }], total: 25000, currency: "XOF", status: "confirmed", payment: "unpaid", note: "",
  store: "Boutique Dakar", adSource: "facebook", utmSource: "facebook", utmCampaign: "Promo janvier", utmContent: "Video 1", link: "storavid…/orders",
};

/** One line as it will look in the Sheet, under the letters Google shows. */
export function ColumnPreview({ columns, language }: { columns: Column[]; /** Of the Sheet, not of the app. */ language: SheetLanguage }) {
  const tr = useT();
  const row = orderRow(columns, "SF-5A43DC05", SAMPLE, language, (c) => translate(language, c));
  return (
    <section aria-label={tr("Preview of one line")}>
      <h3 className="text-sm font-semibold">{tr("Preview of one line")}</h3>
      <div tabIndex={0} role="group" aria-label={tr("Preview of one line")} className="mt-2 overflow-x-auto rounded-field border border-line">
        <table className="text-left text-xs">
          <tbody>
            <tr className="bg-cream text-muted">{columns.map((c, i) => <td key={c.key} className="border-b border-r border-line px-3 py-1 text-center last:border-r-0">{letter(i)}</td>)}</tr>
            <tr>{columns.map((c) => <th key={c.key} scope="col" className="whitespace-nowrap border-b border-r border-line px-3 py-2 font-semibold last:border-r-0">{c.title || "…"}</th>)}</tr>
            <tr>{columns.map((c, i) => <td key={c.key} className="max-w-48 truncate whitespace-nowrap border-r border-line px-3 py-2 last:border-r-0">{String(row[i])}</td>)}</tr>
          </tbody>
        </table>
      </div>
    </section>
  );
}

/** Chosen for each Sheet, and never changed by the language of the app. */
export function LanguageChoice({ value, onChange }: { value: SheetLanguage; onChange: (language: SheetLanguage) => void }) {
  const tr = useT();
  const id = React.useId();
  return (
    <div className="min-w-0 max-sm:w-full">
      <Label htmlFor={id}>{tr("Language of the statuses")}</Label>
      <Select id={id} data-status-language className="mt-2" value={value} aria-describedby={`${id}-help`} onChange={(e) => onChange(e.target.value === "fr" ? "fr" : "en")}>
        <option value="en">{tr("English")}</option>
        <option value="fr">{tr("French")}</option>
      </Select>
      <p id={`${id}-help`} className="mt-1 text-xs text-muted">{tr("Also for payments and countries. It stays the same when you change the language of STORAVID.")}</p>
    </div>
  );
}

/** The two lists. On a phone they are two tabs: the first arranges, the second adds. Everything works with buttons; on a computer the same can be done by dragging, or with the arrow keys on a handle. */
export function ColumnPicker({ value, onChange, language, others, children }: { value: Column[]; onChange: (columns: Column[]) => void; /** The merchant's other Sheets, to copy from. */ others: { id: string; name: string; columns: Column[] }[]; language: SheetLanguage; /** Other choices for this Sheet, above the lists. */ children?: React.ReactNode }) {
  const tr = useT();
  const [query, setQuery] = React.useState("");
  const [side, setSide] = React.useState<"in" | "out">("in");
  const [said, setSaid] = React.useState("");
  const [dragged, setDragged] = React.useState<FieldKey | null>(null);
  const [gap, setGap] = React.useState<number | null>(null);
  const list = React.useRef<HTMLOListElement>(null);
  const id = React.useId();

  const labelOf = (key: FieldKey) => tr(fieldOf(key)!.label);
  const free = FIELDS.filter((f) => !value.some((c) => c.key === f.key));
  const found = free.filter((f) => plain(`${f.title} ${tr(f.label)}`).includes(plain(query.trim())));
  const missing = IMPORTANT.filter((k) => !value.some((c) => c.key === k));
  const problem = columnsProblem(value);

  function place(key: FieldKey, to: number) {
    const from = value.findIndex((c) => c.key === key), column = from < 0 ? { key, title: fieldOf(key)!.title } : value[from];
    const rest = value.filter((c) => c.key !== key), at = Math.max(0, Math.min(from >= 0 && from < to ? to - 1 : to, rest.length));
    onChange([...rest.slice(0, at), column, ...rest.slice(at)]);
    setSaid(tr("{x}: column {n}", { x: labelOf(key), n: letter(at) }));
  }
  function move(key: FieldKey, by: 1 | -1) {
    const i = value.findIndex((c) => c.key === key);
    if (value[i + by]) place(key, by > 0 ? i + 2 : i - 1);
  }
  function remove(key: FieldKey) {
    if (key === "order_id") return;
    onChange(value.filter((c) => c.key !== key));
    setSaid(tr("{x}: taken out", { x: labelOf(key) }));
  }
  const rename = (key: FieldKey, title: string) => onChange(value.map((c) => (c.key === key ? { ...c, title } : c)));

  const end = () => { setDragged(null); setGap(null); };
  const start = (key: FieldKey) => (e: React.DragEvent<HTMLElement>) => {
    e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", key);
    const line = e.currentTarget.closest("li"); if (line) e.dataTransfer.setDragImage(line, 16, 16);
    setDragged(key);
  };
  function over(e: React.DragEvent) {
    if (!dragged) return;
    e.preventDefault();
    const lines = [...(list.current?.children ?? [])], i = lines.findIndex((l) => { const r = l.getBoundingClientRect(); return e.clientY < r.top + r.height / 2; });
    setGap(i < 0 ? lines.length : i);
  }

  return (
    <div className="grid gap-5">
      <div role="tablist" aria-label={tr("Columns")} className="grid grid-cols-2 gap-1 rounded-field border border-line bg-paper p-1 lg:hidden">
        {TABS.map(([key, text]) => (
          <button key={key} type="button" role="tab" id={`${id}-tab-${key}`} aria-selected={side === key} aria-controls={`${id}-panel-${key}`} tabIndex={side === key ? 0 : -1} onClick={() => setSide(key)}
            onKeyDown={(e) => { if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return; e.preventDefault(); const to = key === "in" ? "out" : "in"; setSide(to); document.getElementById(`${id}-tab-${to}`)?.focus(); }}
            className={cn("min-h-11 rounded-lg px-2 text-sm font-semibold transition-colors", side === key ? "bg-ink text-paper" : "text-muted hover:text-ink")}>{tr(text, { n: key === "in" ? value.length : free.length })}</button>
        ))}
      </div>
      <div className={cn("flex flex-wrap items-start justify-between gap-3", side === "out" && "max-lg:hidden")}>
        {children}
        {others.length > 0 && (
          <div className="min-w-0 max-sm:w-full">
            <Label htmlFor={`${id}-copy`}>{tr("Copy the columns of another Sheet")}</Label>
            <Select id={`${id}-copy`} className="mt-2" value="" onChange={(e) => { const o = others.find((x) => x.id === e.target.value); if (o) { onChange(o.columns.map((c) => ({ ...c }))); setSaid(tr("Columns copied from {x}", { x: o.name })); } }}>
              <option value="">{tr("Choose a Sheet")}</option>
              {others.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
            </Select>
          </div>
        )}
        <Button type="button" variant="outline" className="sm:mt-7 max-sm:w-full" onClick={() => { onChange(startColumns()); setSaid(tr("The starting columns are back")); }}><RotateCcw /> {tr("Back to the starting columns")}</Button>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <section id={`${id}-panel-in`} aria-labelledby={`${id}-in`} className={cn("min-w-0", side === "out" && "max-lg:hidden")}>
          <h3 id={`${id}-in`} className="text-sm font-semibold max-lg:sr-only">{tr("Columns in the Sheet")} <span className="font-normal text-muted">({value.length})</span></h3>
          <ol ref={list} onDragOver={over} onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setGap(null); }} onDrop={(e) => { e.preventDefault(); if (dragged && gap !== null) place(dragged, gap); end(); }} className="mt-2 grid gap-2 lg:max-h-[40dvh] lg:overflow-y-auto lg:pr-1">
            {value.map((c, i) => (
              <li key={c.key} data-column={c.key} className={cn("rounded-field border border-line bg-paper p-2", dragged === c.key && "opacity-50", gap === i && "shadow-[0_-3px_0_var(--accent)]", gap === value.length && i === value.length - 1 && "shadow-[0_3px_0_var(--accent)]")}>
                <div className="flex items-center gap-2">
                  <button type="button" draggable onDragStart={start(c.key)} onDragEnd={end} onKeyDown={(e) => { if (e.key === "ArrowUp" || e.key === "ArrowDown") { e.preventDefault(); move(c.key, e.key === "ArrowUp" ? -1 : 1); } }}
                    aria-label={tr("Move {x}: drag, or use the up and down keys", { x: labelOf(c.key) })} className="grid size-8 shrink-0 cursor-grab place-items-center rounded-lg text-muted hover:bg-cream hover:text-ink max-lg:hidden"><GripVertical className="size-4" /></button>
                  <span aria-hidden className="w-6 shrink-0 text-center text-xs font-semibold text-muted">{letter(i)}</span>
                  <Input value={c.title} maxLength={MAX_TITLE} aria-label={tr("Title of the column {x}", { x: labelOf(c.key) })} className="h-9 min-w-0 flex-1 max-lg:h-11" onChange={(e) => rename(c.key, e.target.value)} onBlur={(e) => rename(c.key, cleanTitle(e.target.value))} />
                </div>
                <div className="mt-1 flex items-center gap-1 pl-8 lg:pl-[4.5rem]">
                  <span className="min-w-0 flex-1 text-xs text-muted">{labelOf(c.key)}</span>
                  <Small label={tr("Move {x} up", { x: labelOf(c.key) })} disabled={i === 0} onClick={() => move(c.key, -1)}><ArrowUp /></Small>
                  <Small label={tr("Move {x} down", { x: labelOf(c.key) })} disabled={i === value.length - 1} onClick={() => move(c.key, 1)}><ArrowDown /></Small>
                  {c.key === "order_id" ? <span className="px-2 text-xs font-medium text-muted">{tr("Required")}</span> : <Small label={tr("Take out {x}", { x: labelOf(c.key) })} onClick={() => remove(c.key)}><Minus /></Small>}
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section id={`${id}-panel-out`} aria-labelledby={`${id}-out`} className={cn("min-w-0 rounded-field", side === "in" && "max-lg:hidden")} onDragOver={(e) => { if (dragged && dragged !== "order_id") { e.preventDefault(); setGap(null); } }} onDrop={(e) => { e.preventDefault(); if (dragged) remove(dragged); end(); }}>
          <h3 id={`${id}-out`} className="text-sm font-semibold max-lg:sr-only">{tr("Available columns")} <span className="font-normal text-muted">({free.length})</span></h3>
          <div className="relative mt-2"><Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" /><Input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={tr("Search a column")} aria-label={tr("Search a column")} className="pl-9" /></div>
          <ul className="mt-2 grid gap-2 lg:max-h-[34dvh] lg:overflow-y-auto lg:pr-1">
            {found.map((f) => (
              <li key={f.key} data-free={f.key} draggable onDragStart={start(f.key)} onDragEnd={end} className={cn("flex items-center gap-2 rounded-field border border-dashed border-line p-2 lg:cursor-grab", dragged === f.key && "opacity-50")}>
                <span className="min-w-0 flex-1 pl-1"><span className="block text-sm font-medium">{f.title}</span><span className="block text-xs text-muted">{tr(f.label)}</span></span>
                <Small label={tr("Add {x}", { x: tr(f.label) })} onClick={() => place(f.key, value.length)}><Plus /></Small>
              </li>
            ))}
            {found.length === 0 && <li className="p-2 text-sm text-muted">{free.length ? tr("No column matches.") : tr("All the columns are already in the Sheet.")}</li>}
          </ul>
        </section>
      </div>

      {missing.length > 0 && <Notice tone="info">{tr("Taken out: {x}. The people who deliver usually need it. You can still continue.", { x: missing.map(labelOf).join(", ") })}</Notice>}
      {problem && <Notice tone="danger">{tr(sheetError(problem))}</Notice>}
      <ColumnPreview columns={value} language={language} />
      <p aria-live="polite" className="sr-only">{said}</p>
    </div>
  );
}

function Small({ label, ...props }: { label: string } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" aria-label={label} title={label} className="grid size-8 shrink-0 place-items-center rounded-full border border-field-line text-ink transition-colors hover:border-ink hover:bg-cream disabled:opacity-35 pointer-coarse:size-11 [&_svg]:size-4" {...props} />;
}
