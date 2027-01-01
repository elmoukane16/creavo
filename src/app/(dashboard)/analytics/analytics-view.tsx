"use client";

import * as React from "react";
import Link from "next/link";
import { AlertTriangle, BarChart3 } from "lucide-react";
import { useT } from "@/lib/i18n/use-t";
import { BarSeries } from "@/components/dashboard/bar-series";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, Td, Th } from "@/components/ui/table";
import { loadSales } from "@/lib/analytics/load";
import { CHANNELS, filterSales, groupSales, ordersOverTime, periodOf, PERIODS, totalsOf, type Group, type Money, type Sale } from "@/lib/analytics/report";
import type { Store } from "@/lib/commerce/types";
import { formatCurrency } from "@/lib/utils";

const today = () => new Date().toLocaleDateString("sv-SE");
const percent = (n: number | null) => (n === null ? "–" : `${Math.round(n * 100)}%`);
const whole = (n: number) => (Math.abs(n) < 100 ? Math.round(n * 100) / 100 : Math.round(n));

function Amounts({ list }: { list: Money[] }) {
  const tr = useT();
  return list.length ? <>{list.map((m) => <span key={m.currency} className="block whitespace-nowrap">{formatCurrency(whole(m.amount), m.currency)}</span>)}</> : <>–</>;
}

function Breakdown({ title, head, rows, units }: { title: string; head: string; rows: Group[]; units?: boolean }) {
  const tr = useT();
  const [more, setMore] = React.useState(false);
  const shown = more ? rows : rows.slice(0, 8);
  return (
    <Card>
      <CardHeader><CardTitle>{tr(title)}</CardTitle></CardHeader>
      <div className="mt-3">
        <Table>
          <thead><tr><Th>{head}</Th><Th className="text-right">{tr("Orders")}</Th>{units && <Th className="text-right">{tr("Items")}</Th>}<Th className="text-right">{tr("Delivered")}</Th><Th className="text-right">{tr("Delivery rate")}</Th><Th className="text-right">{tr("Sales")}</Th></tr></thead>
          <tbody>
            {shown.map((g) => (
              <tr key={g.key}>
                <Td label={head}>{units ? g.label : tr(g.label)}</Td><Td label={tr("Orders")} className="text-right tabular-nums">{g.orders}</Td>
                {units && <Td label={tr("Items")} className="text-right tabular-nums">{g.units}</Td>}
                <Td label={tr("Delivered")} className="text-right tabular-nums">{g.delivered}</Td><Td label={tr("Delivery rate")} className="text-right tabular-nums">{percent(g.deliveryRate)}</Td>
                <Td label={tr("Sales")} className="text-right tabular-nums"><Amounts list={g.expected} /></Td>
              </tr>
            ))}
          </tbody>
        </Table>
      </div>
      {rows.length > 8 && <div className="p-4"><Button variant="outline" size="sm" onClick={() => setMore(!more)}>{more ? tr("Show fewer") : tr("Show all {n}", { n: rows.length })}</Button></div>}
    </Card>
  );
}

export function AnalyticsView() {
  const tr = useT();
  const [data, setData] = React.useState<{ sales: Sale[]; stores: Store[] } | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [days, setDays] = React.useState(30);
  const [country, setCountry] = React.useState("");
  const [channel, setChannel] = React.useState("");
  const [storeId, setStoreId] = React.useState("");

  const load = React.useCallback(async () => {
    setError(null);
    try { setData(await loadSales()); } catch (e) { setError(e instanceof Error ? e.message : "Could not load your sales."); }
  }, []);
  React.useEffect(() => { void load(); }, [load]);

  const period = periodOf(days, today());
  const sales = React.useMemo(() => data && filterSales(data.sales, { ...period, country, channel, storeId }), [data, period.from, period.to, country, channel, storeId]); // eslint-disable-line react-hooks/exhaustive-deps
  const t = sales && totalsOf(sales);
  const chart = React.useMemo(() => (sales ? ordersOverTime(sales, period.from, period.to) : []), [sales, period.from, period.to]);

  const header = <PageHeader title={tr("Analytics")} description={tr("Worked out from your saved orders. Ad costs and profit are not included, because STORAVID does not know them.")} />;
  if (error) return <>{header}<Card><EmptyState icon={AlertTriangle} title={tr("Could not load your sales")} description={tr(error)}><Button variant="outline" onClick={() => void load()}>{tr("Try again")}</Button></EmptyState></Card></>;
  if (!data || !sales || !t) return <>{header}<Skeleton className="h-96" /></>;
  if (!data.sales.length) return <>{header}<Card><EmptyState icon={BarChart3} title={tr("No orders yet")} description={tr("Your figures appear here after the first order.")}><Button asChild variant="outline"><Link href="/orders">{tr("Go to Orders")}</Link></Button></EmptyState></Card></>;

  const countries = [...new Set(data.sales.map((s) => s.country))].sort();
  return (
    <>
      {header}
      <div className="mb-5 grid grid-cols-2 gap-3 lg:flex">
        <Select aria-label={tr("Period")} value={days} onChange={(e) => setDays(Number(e.target.value))} className="lg:w-44">{PERIODS.map((p) => <option key={p.days} value={p.days}>{tr(p.label)}</option>)}</Select>
        <Select aria-label={tr("Country")} value={country} onChange={(e) => setCountry(e.target.value)} className="lg:w-44"><option value="">{tr("All countries")}</option>{countries.map((c) => <option key={c} value={c}>{tr(c)}</option>)}</Select>
        <Select aria-label={tr("Source")} value={channel} onChange={(e) => setChannel(e.target.value)} className="lg:w-44"><option value="">{tr("All sources")}</option>{CHANNELS.map((c) => <option key={c.id} value={c.id}>{tr(c.label)}</option>)}</Select>
        {data.stores.length > 0 && <Select aria-label={tr("Store")} value={storeId} onChange={(e) => setStoreId(e.target.value)} className="lg:w-44"><option value="">{tr("All stores")}</option>{data.stores.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select>}
      </div>
      {sales.length === 0 ? <Card><EmptyState icon={BarChart3} title={tr("No orders match")} description={tr("Try a longer period or another filter.")} /></Card> : (
        <div className="space-y-6">
          <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {([
              ["Orders", t.orders, `${t.open} still open`],
              ["Sales", <Amounts key="s" list={t.expected} />, "Without cancelled, returned or refunded orders"],
              ["Money received", <Amounts key="p" list={t.paid} />, "Orders marked paid"],
              ["Average order", <Amounts key="a" list={t.average} />, ""],
              ["Delivery rate", percent(t.deliveryRate), tr("{delivered} delivered, {returned} returned, {cancelled} cancelled", { delivered: t.delivered, returned: t.returned, cancelled: t.cancelled })],
              ["Confirmation rate", percent(t.confirmationRate), "Of the orders you have answered"],
              ["Customers", t.customers, "By phone number"],
              ["Ordered more than once", t.returningCustomers, "In this period"],
            ] as const).map(([label, value, note]) => (
              <Card key={label} className="p-4"><dt className="text-xs text-muted">{tr(label)}</dt><dd className="mt-1 text-xl font-semibold tabular-nums">{value}</dd>{note && <p className="mt-1 text-xs text-muted">{tr(note)}</p>}</Card>
            ))}
          </dl>
          <Card><CardHeader><CardTitle>{tr("Orders over time")}</CardTitle></CardHeader><CardContent><BarSeries data={chart} title={tr("Orders over time")} color="fill-chart-orders" format={(n) => (n === 1 ? tr("1 order") : tr("{n} orders", { n }))} axis={String} /></CardContent></Card>
          <Breakdown title={tr("Products")} head={tr("Product")} rows={groupSales(sales, "product")} units />
          <div className="grid gap-6 xl:grid-cols-2">
            <Breakdown title={tr("Countries")} head={tr("Country")} rows={groupSales(sales, "country")} />
            <Breakdown title={tr("Where orders come from")} head={tr("Source")} rows={groupSales(sales, "channel")} />
          </div>
          <Breakdown title={tr("Cities")} head={tr("City")} rows={groupSales(sales, "city")} />
          <p className="text-xs text-muted">{tr("An order’s country is the one its product is sold in. Orders typed by hand without a product show as “Not known”.")}</p>
        </div>
      )}
    </>
  );
}
