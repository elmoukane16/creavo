"use client";

import * as React from "react";
import Link from "next/link";
import { AlertTriangle, Download, Plus, Search, SlidersHorizontal, Trash2, Upload, Users } from "lucide-react";
import { AddCustomer } from "@/components/crm/add-customer";
import { CustomerCard, StatusPill } from "@/components/crm/customer-card";
import { FilterSheet, NO_FILTER, type CustomerFilter } from "@/components/crm/filter-sheet";
import { LanguageToggle } from "@/components/crm/language-toggle";
import { today, useCrm, useIsPhone } from "@/components/crm/use-crm";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, Td, Th } from "@/components/ui/table";
import { useList } from "@/lib/commerce/use-list";
import { customersCsv, readCustomerCsv } from "@/lib/crm/csv";
import { crmError } from "@/lib/crm/labels";
import { importCustomers, listCrmCustomers, listCrmOrders } from "@/lib/crm/repository";
import { customerTotals, filterCustomers, joinCustomers, SEGMENTS, sortCustomers, SORTS, type CustomerSort, type Segment } from "@/lib/crm/summary";
import { deleteCustomer } from "@/lib/storefront/repository";
import { cn } from "@/lib/utils";

const STEP = 30; // cards added at a time on phones

export function CustomersView() {
  const { t, language, money, date } = useCrm();
  const phone = useIsPhone();
  const { items: customers, error, refresh } = useList(listCrmCustomers);
  const { items: orders, error: ordersError, refresh: refreshOrders } = useList(listCrmOrders);
  const [q, setQ] = React.useState("");
  const [filter, setFilter] = React.useState<CustomerFilter>(NO_FILTER);
  const [filtering, setFiltering] = React.useState(false);
  const [shown, setShown] = React.useState(STEP);
  const [adding, setAdding] = React.useState(false);
  const [toDelete, setToDelete] = React.useState<{ id: string; name: string } | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [deleteError, setDeleteError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<{ text: string; bad?: boolean } | null>(null);
  const file = React.useRef<HTMLInputElement>(null);
  const list = React.useRef<HTMLDivElement>(null);
  const closeFilters = React.useCallback(() => setFiltering(false), []);
  const closeAdding = React.useCallback(() => setAdding(false), []);

  const all = React.useMemo(() => (customers && orders ? joinCustomers(customers, orders) : null), [customers, orders]);
  const rows = React.useMemo(() => all && sortCustomers(filterCustomers(all, { q, ...filter }, today()), filter.sort), [all, q, filter]);
  const totals = all && customerTotals(all, today());
  const tags = [...new Set(customers?.flatMap((c) => c.tags) ?? [])].sort((a, b) => a.localeCompare(b));
  const active = Number(filter.segment !== "all") + Number(filter.tag !== "") + Number(filter.sort !== NO_FILTER.sort);
  const change = (next: CustomerFilter) => { setFilter(next); setShown(STEP); };

  async function confirmDelete() {
    if (!toDelete) return;
    setBusy(true);
    setDeleteError(null);
    try {
      await deleteCustomer(toDelete.id);
      setToDelete(null);
      await refresh();
    } catch (e) {
      setDeleteError(crmError(e, language));
    } finally { setBusy(false); }
  }

  async function importFile(chosen: File | undefined) {
    if (!chosen) return;
    setNotice(null);
    setBusy(true);
    try {
      if (chosen.size > 1_000_000) return setNotice({ text: t.tooBig, bad: true });
      const read = readCustomerCsv(await chosen.text());
      if (read.error) throw new Error(read.error);
      const added = read.customers.length ? await importCustomers(read.customers) : 0;
      setNotice({ text: t.imported(added, read.customers.length - added, read.skipped) });
      await refresh();
    } catch (e) {
      setNotice({ text: crmError(e, language), bad: true });
    } finally {
      setBusy(false);
      if (file.current) file.current.value = "";
    }
  }

  function exportFile() {
    if (!rows?.length) return;
    const url = URL.createObjectURL(new Blob(["\ufeff" + customersCsv(rows)], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `customers-${today()}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  /** A figure in the overview shows the customers behind it. */
  function showGroup(segment: Segment) {
    change({ ...filter, segment });
    if (phone) list.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  const failed = error ?? ordersError;
  const select = "h-11 rounded-field border border-field-line bg-field px-3 text-sm focus-visible:border-field-focus sm:h-10 pointer-coarse:h-11";
  const tiles = totals && ([["total", "all"], ["new", "new"], ["returning", "returning"], ["multiple", "multiple"], ["due", "due"]] as const);

  return (
    <div lang={language}>
      <header className="mb-5 sm:mb-8">
        <div className="flex items-center justify-between gap-3"><h1 className="text-3xl font-semibold leading-tight tracking-[-0.035em] sm:text-4xl">{t.title}</h1><LanguageToggle /></div>
        <p className="mt-1.5 max-w-2xl text-sm text-muted">{t.intro}</p>
      </header>
      <input ref={file} type="file" accept=".csv,text/csv" className="sr-only" tabIndex={-1} aria-label={t.importFile} onChange={(e) => void importFile(e.target.files?.[0])} />
      <div className="mb-4 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
        <Button className="max-sm:col-span-2 max-sm:h-12" onClick={() => setAdding(true)}><Plus /> {t.add}</Button>
        <Button variant="outline" className="max-sm:h-11 max-sm:px-2" disabled={busy} onClick={() => file.current?.click()}><Upload /> {t.importCsv}</Button>
        <Button variant="outline" className="max-sm:h-11 max-sm:px-2" disabled={!rows?.length} onClick={exportFile}><Download /> {t.exportCsv}</Button>
      </div>
      {notice && <p role={notice.bad ? "alert" : "status"} className={cn("mb-4 rounded-field px-3 py-2 text-sm", notice.bad ? "bg-danger-soft text-danger" : "bg-cream")}>{notice.text}</p>}

      {failed ? (
        <Card><EmptyState icon={AlertTriangle} title={t.loadFailed} description={crmError(failed, language)}><Button variant="outline" onClick={() => { void refresh(); void refreshOrders(); }}>{t.retry}</Button></EmptyState></Card>
      ) : !rows || !totals || !tiles ? (
        <div role="status" data-skeleton aria-label={t.loading} className="space-y-3"><div className="grid grid-cols-3 gap-2 sm:gap-3 xl:grid-cols-6">{[0, 1, 2, 3, 4, 5].map((i) => <Skeleton key={i} className="h-20" />)}</div>{[0, 1, 2].map((i) => <Skeleton key={i} className="h-24" />)}</div>
      ) : totals.total === 0 ? (
        <Card><EmptyState icon={Users} title={t.empty} description={t.emptyText}><Button onClick={() => setAdding(true)}><Plus /> {t.add}</Button></EmptyState></Card>
      ) : (
        <>
          <section aria-label={t.overview} className="mb-4">
            <ul className="grid grid-cols-3 gap-2 sm:gap-3 xl:grid-cols-6">
              {tiles.map(([key, segment]) => (
                <li key={key}>
                  <button type="button" aria-pressed={filter.segment === segment} onClick={() => showGroup(segment)} className={cn("flex size-full flex-col justify-between rounded-card border bg-surface p-3 text-left shadow-xs transition-colors hover:border-field-line sm:p-4", filter.segment === segment && segment !== "all" ? "border-accent" : "border-line")}>
                    <span className="block text-xs text-muted">{t.totals[key]}</span><span className="mt-1 block text-xl font-semibold tabular-nums sm:text-2xl">{totals[key]}</span>
                  </button>
                </li>
              ))}
              <li><Card className="flex size-full flex-col justify-between p-3 sm:p-4"><span className="block text-xs text-muted">{t.totals.orders}</span><span className="mt-1 block text-xl font-semibold tabular-nums sm:text-2xl">{totals.orders}</span></Card></li>
            </ul>
            <p className="mt-2 text-xs text-muted">{t.totalsHint}</p>
          </section>

          <div ref={list} className="scroll-mt-20">
            <Card>
              <div className="flex gap-2 border-b border-line p-3 sm:flex-wrap sm:items-center sm:p-4">
                <div className="relative min-w-0 flex-1 sm:w-72 sm:flex-none">
                  <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
                  <Input type="search" enterKeyHint="search" value={q} onChange={(e) => { setQ(e.target.value); setShown(STEP); }} placeholder={t.search} className="pl-9 max-md:h-11" aria-label={t.searchLabel} />
                </div>
                {phone ? (
                  <Button variant="outline" className="relative h-11 shrink-0 px-3.5" aria-label={active ? `${t.filters} (${active})` : t.filters} onClick={() => setFiltering(true)}>
                    <SlidersHorizontal />{active > 0 && <span aria-hidden className="absolute -right-1.5 -top-1.5 grid size-5 place-items-center rounded-full bg-accent text-[11px] font-semibold text-on-accent">{active}</span>}
                  </Button>
                ) : (
                  <>
                    <select value={filter.segment} onChange={(e) => change({ ...filter, segment: e.target.value as Segment })} aria-label={t.group} className={select}>{SEGMENTS.map((s) => <option key={s.id} value={s.id}>{t.segments[s.id]}</option>)}</select>
                    {tags.length > 0 && <select value={filter.tag} onChange={(e) => change({ ...filter, tag: e.target.value })} aria-label={t.tag} className={select}><option value="">{t.anyTag}</option>{tags.map((x) => <option key={x}>{x}</option>)}</select>}
                    <select value={filter.sort} onChange={(e) => change({ ...filter, sort: e.target.value as CustomerSort })} aria-label={t.sortBy} className={select}>{SORTS.map((s) => <option key={s} value={s}>{t.sorts[s]}</option>)}</select>
                  </>
                )}
              </div>
              <p role="status" className="px-4 pt-3 text-xs text-muted">{t.found(rows.length)}{filter.segment !== "all" && ` · ${t.segments[filter.segment]}`}{filter.tag && ` · ${filter.tag}`}</p>
              {rows.length === 0 ? (
                <EmptyState icon={Users} title={t.noMatch} description={t.noMatchText}><Button variant="outline" onClick={() => { setQ(""); change(NO_FILTER); }}>{t.clear}</Button></EmptyState>
              ) : phone ? (
                <>
                  <ul>{rows.slice(0, shown).map((row) => <CustomerCard key={row.customer.id} row={row} />)}</ul>
                  {rows.length > shown && <div className="border-t border-line p-3"><Button variant="outline" className="h-12 w-full" onClick={() => setShown((n) => n + STEP)}>{t.more}</Button></div>}
                </>
              ) : (
                <Table>
                  <thead><tr><Th>{t.columns.customer}</Th><Th>{t.columns.city}</Th><Th>{t.columns.tags}</Th><Th>{t.columns.orders}</Th><Th>{t.columns.delivered}</Th><Th>{t.columns.last}</Th><Th className="text-right">{t.columns.paid}</Th><Th><span className="sr-only">{t.columns.actions}</span></Th></tr></thead>
                  <tbody>
                    {rows.map(({ customer: c, stats }) => (
                      <tr key={c.id} className="hover:bg-cream/40">
                        <Td label={t.columns.customer}><span className="flex items-center gap-2"><Link href={`/customers/${c.id}`} title={c.name} className="max-w-44 truncate font-medium underline 2xl:max-w-72">{c.name}</Link><StatusPill stats={stats} /></span><p className="text-xs text-muted">{c.phone}</p></Td>
                        <Td label={t.columns.city}>{c.city || "—"}</Td>
                        <Td label={t.columns.tags} className="text-muted"><span title={c.tags.join(", ")} className="block max-w-32 truncate 2xl:max-w-56">{c.tags.join(", ") || "—"}</span></Td>
                        <Td label={t.columns.orders}>{stats.orders.length}</Td>
                        <Td label={t.columns.delivered}>{stats.delivered}</Td>
                        <Td label={t.columns.last} className="text-muted">{stats.lastOrderOn ? date(stats.lastOrderOn) : "—"}</Td>
                        <Td label={t.columns.paid} className="text-right font-medium">{money(stats.paid) || "—"}</Td>
                        <Td className="text-right"><Button variant="ghost" size="sm" aria-label={t.remove.label(c.name)} onClick={() => { setDeleteError(null); setToDelete(c); }}><Trash2 /></Button></Td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              )}
            </Card>
          </div>
        </>
      )}
      <FilterSheet open={filtering} onClose={closeFilters} filter={filter} onChange={change} tags={tags} count={rows?.length ?? 0} />
      <AddCustomer open={adding} onClose={closeAdding} onAdded={() => { setAdding(false); void refresh(); }} />
      <ConfirmDialog
        open={toDelete !== null} title={t.remove.title} description={t.remove.text(toDelete?.name ?? "")} confirmLabel={t.remove.confirm} cancelLabel={t.form.cancel}
        busy={busy} error={deleteError} onConfirm={() => void confirmDelete()} onCancel={() => setToDelete(null)}
      />
    </div>
  );
}
