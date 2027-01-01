"use client";

import * as React from "react";
import Link from "next/link";
import { Banknote, CircleAlert, Clapperboard, Film, ImageIcon, type LucideIcon, Package, Plus, RefreshCw, Rocket, ShoppingBag } from "lucide-react";
import { translate } from "@/lib/i18n/translate";
import { currentLanguage, currentLocale } from "@/lib/language-store";
import { useT } from "@/lib/i18n/use-t";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/shared/status-badge";
import { ProductImage } from "@/components/products/product-image";
import { useUser } from "@/components/providers/user-provider";
import { summarizeOrders } from "@/lib/commerce/summary";
import type { Order, OrderStatus } from "@/lib/commerce/types";
import { useDashboard, type DashboardData } from "@/lib/dashboard/use-dashboard";
import { ordersInPeriod, RANGES, series, type Range } from "@/lib/dashboard/series";
import { videoTypes } from "@/lib/ugc/options";
import { formatMoney as money } from "@/lib/commerce/money";
import { formatAmount } from "@/lib/currency";
import { cn, formatDate, formatNumber } from "@/lib/utils";
import { NEW_ORDERS_EVENT } from "@/components/layout/notifications-menu";
import { BarSeries } from "./bar-series";

const card = "min-w-0 rounded-card border border-line bg-surface shadow-xs";
/** From a billion up the full amount no longer fits a card, so it is shortened; the full one is in the tooltip. */
const headline = (value: number, currency: string, mixed: boolean) => value < 1e9 ? money(value, currency, mixed)
  : formatAmount(value, currency, currentLocale(), { code: true, compact: true });

const actions = [
  { label: "Launch a product", href: "/launch", icon: Rocket },
  { label: "Add product", href: "/products/new", icon: Plus },
  { label: "Create UGC video", href: "/ugc-studio", icon: Clapperboard },
  { label: "Create image ad", href: "/image-studio", icon: ImageIcon },
  { label: "View orders", href: "/orders", icon: ShoppingBag },
];

export function DashboardView() {
  const tr = useT();
  const user = useUser();
  const { data, error, loading, refresh } = useDashboard(user.id);
  // The bell checks once a minute; when it finds new orders, the numbers here follow.
  React.useEffect(() => {
    const reload = () => void refresh();
    window.addEventListener(NEW_ORDERS_EVENT, reload);
    return () => window.removeEventListener(NEW_ORDERS_EVENT, reload);
  }, [refresh]);

  return (
    <div className="space-y-4 sm:space-y-5">
      <nav aria-label={tr("Quick actions")} className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:gap-2.5">
        {actions.map((a, i) => (
          <Link
            key={a.href} href={a.href}
            className={cn(
              "inline-flex min-h-12 items-center justify-center gap-1.5 rounded-full border px-2.5 text-xs text-center font-medium leading-tight sm:whitespace-nowrap min-[360px]:gap-2 min-[360px]:px-3 min-[360px]:text-[13px] transition-[color,background-color,border-color,filter] sm:min-h-[42px] sm:px-4 sm:text-sm",
              i === 0 ? "col-span-2 border-transparent bg-accent bg-(image:--primary) bg-origin-border text-on-accent hover:brightness-110" : "border-field-line hover:border-ink hover:bg-surface",
            )}
          >
            <a.icon className={cn("size-[18px] shrink-0", i > 0 && "text-muted")} /> {tr(a.label)}
          </Link>
        ))}
      </nav>
      {error && !data ? (
        <section className={cn(card, "pt-4")} role="alert">
          <CircleAlert aria-hidden className="mb-1 ml-5 size-5 text-danger" />
          <Empty title={tr("Could not load your dashboard")} text={tr(error)}><Button variant="outline" onClick={() => void refresh()}><RefreshCw /> {tr("Try again")}</Button></Empty>
        </section>
      ) : loading || !data ? <Loading /> : <Content data={data} />}
    </div>
  );
}

function Loading() {
  const tr = useT();
  return (
    <div role="status" aria-label={tr("Loading dashboard")} className="space-y-5">
      <Skeleton className="h-32 rounded-card" />
      <div className="grid gap-5 lg:grid-cols-5"><Skeleton className="h-72 lg:col-span-3 rounded-card" /><Skeleton className="h-72 lg:col-span-2 rounded-card" /></div>
      <Skeleton className="h-64 rounded-card" />
    </div>
  );
}

function Empty({ title, text, children }: { title: string; text: string; children?: React.ReactNode }) {
  const tr = useT();
  return (
    <div className="px-5 pt-2 pb-5 text-sm">
      <p className="font-semibold">{tr(title)}</p>
      <p className="mt-0.5 max-w-[46ch] text-muted">{tr(text)}</p>
      {children && <div className="mt-3.5">{children}</div>}
    </div>
  );
}

function Content({ data }: { data: DashboardData }) {
  const tr = useT();
  const { products, orders } = data;
  const videos = data.assets.filter((a) => a.kind === "video" && a.status === "completed").length;
  const projects = data.projects.length + data.videos.length;
  const { toFulfil, revenue } = summarizeOrders(orders);
  // Each currency is counted on its own; amounts in different currencies are never added together.
  const mixed = new Set([...orders, ...products].map((x) => x.currency)).size > 1;
  const [main, ...others] = [...revenue].sort((a, b) => b.paidOrders - a.paidOrders);

  const stats: Stat[] = [
    { label: "Total products", icon: Package, href: "/products", value: formatNumber(products.length), hint: tr("{n} active", { n: formatNumber(products.filter((p) => p.status === "active").length) }) },
    { label: "Total orders", icon: ShoppingBag, href: "/orders", value: formatNumber(orders.length), hint: !orders.length ? "None yet" : toFulfil ? `${formatNumber(toFulfil)} to fulfil` : "All handled", urgent: toFulfil > 0 },
    { label: "Videos created", icon: Film, href: "/ugc-studio", value: formatNumber(videos), hint: projects === 1 ? tr("1 project") : projects ? tr("{n} projects", { n: projects }) : "No projects yet" },
  ];
  if (main) {
    stats.push({
      label: "Revenue", icon: Banknote, href: "/orders", value: headline(main.total, main.currency, mixed), full: money(main.total, main.currency, mixed),
      hint: [main.paidOrders === 1 ? tr("1 order marked paid") : tr("{n} orders marked paid", { n: formatNumber(main.paidOrders) }), ...others.map((r) => tr("plus {amount}", { amount: headline(r.total, r.currency, mixed) }))].join(", "),
    });
  }

  return (
    <>
      <Overview stats={stats} />
      <Performance orders={orders} mixed={mixed} published={data.pages.some((p) => p.status === "published")} />
      {orders.length > 0 && <OrderStages orders={orders} />}
      <div className="grid gap-4 sm:gap-5 lg:grid-cols-2 xl:grid-cols-[1.35fr_1fr_1fr]">
        <RecentOrders orders={orders} mixed={mixed} />
        <RecentProducts data={data} mixed={mixed} />
        <RecentVideos data={data} />
      </div>
    </>
  );
}

interface Stat { label: string; icon: LucideIcon; href: string; value: string; hint: string; full?: string; urgent?: boolean }

/** One panel split by hairlines. The 1px gaps over a line-coloured background draw them at any column count. */
function Overview({ stats }: { stats: Stat[] }) {
  const tr = useT();
  return (
    <section aria-label={tr("Overview")} className={cn("grid grid-cols-2 gap-px overflow-hidden rounded-card border border-line bg-line shadow-xs", stats.length === 4 ? "lg:grid-cols-4" : "sm:grid-cols-3")}>
      {stats.map((s, i) => (
        <Link key={s.label} href={s.href} className={cn("min-w-0 bg-surface px-4 py-3.5 transition-colors hover:bg-cream/50 sm:px-5 sm:py-5", stats.length === 3 && i === 2 && "col-span-2 sm:col-span-1")}>
          <span className="flex items-center justify-between text-sm font-medium text-muted">{tr(s.label)}<s.icon className="hidden size-[18px] sm:block" /></span>
          <span title={s.full} className="mt-1 block truncate text-[clamp(1.0625rem,5.4vw,1.5rem)] leading-tight font-semibold tracking-tight tabular-nums sm:mt-2 sm:text-[28px]">{s.value}</span>
          <span className={cn("mt-0.5 block text-[13px]", s.urgent ? "font-semibold text-ink" : "text-muted")}>{tr(s.hint)}</span>
        </Link>
      ))}
    </section>
  );
}

const count = (v: number) => translate(currentLanguage(), v === 1 ? "1 order" : "{n} orders", { n: formatNumber(v) });
const compact = { format: (n: number) => new Intl.NumberFormat(currentLocale(), { notation: "compact" }).format(n) };

function Performance({ orders, mixed, published }: { orders: Order[]; mixed: boolean; published: boolean }) {
  const tr = useT();
  const [range, setRange] = React.useState<Range>(30);
  const [picked, setPicked] = React.useState("");
  const today = new Date().toLocaleDateString("en-CA");
  const current = ordersInPeriod(orders, range, today);
  const before = ordersInPeriod(orders, range, today, 1).length;
  const paid = orders.filter((o) => o.payment === "paid");
  const currencies = summarizeOrders(orders).revenue.sort((a, b) => b.paidOrders - a.paidOrders).map((r) => r.currency);
  const currency = currencies.includes(picked as never) ? picked : currencies[0];

  const orderBars = React.useMemo(() => series(orders, range, today, () => 1), [orders, range, today]);
  const revenueBars = React.useMemo(() => series(orders.filter((o) => o.payment === "paid" && o.currency === currency), range, today, (o) => o.total), [orders, range, today, currency]);
  const earned = revenueBars.reduce((a, b) => a + b.value, 0);
  const note = range === 90 ? tr("by week") : tr("by day");

  return (
    <section aria-labelledby="performance" className="space-y-4 pt-1">
      <div className="flex items-center justify-between gap-2 sm:gap-4">
        <h2 id="performance" className="font-semibold tracking-tight">{tr("Performance")}</h2>
        <div role="group" aria-label={tr("Date range")} className="flex rounded-full border border-line bg-field p-[3px]">
          {RANGES.map((r) => (
            <button
              key={r} type="button" aria-pressed={r === range} onClick={() => setRange(r)}
              className={cn("min-h-8 rounded-full px-1.5 text-[13px] font-medium whitespace-nowrap transition-colors pointer-coarse:min-h-11 min-[360px]:px-3 min-[360px]:text-sm sm:px-3.5", r === range ? "bg-accent text-on-accent" : "text-muted hover:text-ink")}
            >{tr("{r} days", { r })}</button>
          ))}
        </div>
      </div>

      <div className={cn("grid gap-4 sm:gap-5", paid.length > 0 && "lg:grid-cols-5")}>
        <div className={cn(card, paid.length > 0 && "lg:col-span-3")}>
          <h3 className="px-5 pt-5 text-sm font-semibold">{tr("Orders")}</h3>
          {current.length === 0 ? (
            orders.length > 0 ? <Empty title={tr("No orders in this period")} text={tr("Choose a longer range to see earlier orders.")} />
              : published ? <Empty title={tr("No orders yet")} text={tr("Your sales page is live. Share its link, and each order will show here on the day it arrives.")}><Button asChild variant="outline"><Link href="/landing-pages">{tr("Open Landing Pages")}</Link></Button></Empty>
                : <Empty title={tr("No orders yet")} text={tr("Publish a sales page and share its link. Each order will show here on the day it arrives.")}><Button asChild variant="outline"><Link href="/landing-pages">{tr("Open Landing Pages")}</Link></Button></Empty>
          ) : (
            <div className="px-5 pb-4">
              <p className="mt-1 text-2xl font-semibold tracking-tight tabular-nums">{formatNumber(current.length)}</p>
              <p className="text-[13px] text-muted">{tr("{before} in the {range} days before, shown {note}", { before: formatNumber(before), range, note })}</p>
              <BarSeries data={orderBars} title={tr("Orders {note}, last {range} days", { note, range })} color="fill-chart-orders" format={count} axis={formatNumber} />
            </div>
          )}
        </div>

        {paid.length > 0 && currency && (
          <div className={cn(card, "lg:col-span-2")}>
            <div className="flex items-center justify-between gap-3 px-5 pt-5">
              <h3 className="text-sm font-semibold">{tr("Revenue from paid orders")}</h3>
              {currencies.length > 1 && (
                <select aria-label={tr("Currency")} value={currency} onChange={(e) => setPicked(e.target.value)} className="-my-1 rounded-field border border-field-line bg-field px-2 py-1 text-[13px] pointer-coarse:min-h-11">
                  {currencies.map((c) => <option key={c} value={c}>{tr(c)}</option>)}
                </select>
              )}
            </div>
            {earned === 0 ? <Empty title={tr("No paid orders in this period")} text={tr("Orders count here once you mark them paid.")} /> : (
              <div className="px-5 pb-4">
                <p className="mt-1 truncate text-2xl font-semibold tracking-tight tabular-nums">{money(earned, currency, mixed)}</p>
                <p className="text-[13px] text-muted">{tr("By order date, shown {note}", { note })}</p>
                <BarSeries data={revenueBars} title={tr("Paid revenue in {currency} {note}, last {range} days", { currency, note, range })} color="fill-chart-revenue" format={(v) => money(v, currency, mixed)} axis={(v) => compact.format(v)} />
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

const stages: OrderStatus[] = ["pending", "confirmed", "processing", "shipped", "delivered"];

/** The road every cash-on-delivery order takes. The first stop is the merchant's to-do list: buyers to call. */
function OrderStages({ orders }: { orders: Order[] }) {
  const tr = useT();
  const n = (s: OrderStatus) => orders.filter((o) => o.status === s).length;
  const ended = (["returned", "cancelled", "refunded"] as const).filter((s) => n(s) > 0).map((s) => tr(`{n} ${s}`, { n: formatNumber(n(s)) })).join(", ");
  return (
    <section aria-labelledby="stages" className={cn(card, "px-3 py-4 min-[360px]:px-4 sm:px-5 sm:py-[18px]")}>
      <div className="flex flex-wrap justify-between gap-x-4 gap-y-1">
        <h3 id="stages" className="text-sm font-semibold">{tr("Where your orders stand")}</h3>
        {(n("pending") > 0 || ended) && (
          <p className="text-[13px] text-muted">
            {n("pending") > 0 && <strong className="font-semibold text-ink">{tr("{x} to confirm by phone", { x: formatNumber(n("pending")) })}</strong>}
            {n("pending") > 0 && ended && ", "}{ended}
          </p>
        )}
      </div>
      <ol className="mt-4 grid grid-cols-[repeat(5,auto)]">
        {stages.map((status, i) => {
          const total = n(status);
          const call = i === 0 && total > 0;
          return (
            <li key={status} className="relative pt-5">
              {i < stages.length - 1 && <span aria-hidden className="absolute inset-x-0 top-[5px] h-0.5 bg-line" />}
              <span aria-hidden className={cn("absolute top-0 left-0 size-3 rounded-full border-2", call ? "border-accent bg-accent" : total ? "border-ink bg-ink" : "border-mist bg-surface")} />
              <span className="block text-lg leading-tight font-semibold tracking-tight tabular-nums sm:text-xl">{formatNumber(total)}</span>
              <span className={cn("block text-[10px] first-letter:uppercase min-[360px]:text-[11px] sm:text-[13px]", call ? "font-semibold text-ink" : "text-muted")}>{tr(status)}</span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function Panel({ title, link, className, children }: { title: string; link?: { label: string; href: string }; className?: string; children: React.ReactNode }) {
  const tr = useT();
  return (
    <section className={cn(card, "pb-1.5", className)}>
      <div className="flex items-center justify-between gap-3 px-5 pt-4 pb-1.5">
        <h3 className="text-sm font-semibold">{tr(title)}</h3>
        {link && <Link href={link.href} className="-my-3 py-3 text-[13px] text-muted underline decoration-line underline-offset-4 transition-colors hover:text-ink hover:decoration-ink">{tr(link.label)}</Link>}
      </div>
      {children}
    </section>
  );
}

const line = "flex items-center gap-3 px-5 py-2.5 text-sm transition-colors hover:bg-cream/50";

function RecentOrders({ orders, mixed }: { orders: Order[]; mixed: boolean }) {
  const tr = useT();
  return (
    <Panel title={tr("Recent orders")} link={orders.length ? { label: "All orders", href: "/orders" } : undefined} className="lg:col-span-2 xl:col-span-1">
      {orders.length === 0 ? (
        <p className="px-5 pt-2 pb-5 text-sm text-muted">{tr("Your five latest orders will be listed here. Sold one by phone?")} <Link href="/orders" className="font-medium text-ink underline underline-offset-4">{tr("Add it yourself")}</Link>.</p>
      ) : (
        <ul>
          {orders.slice(0, 5).map((o) => (
            <li key={o.id}>
              <Link href={o.reference ? `/orders?order=${encodeURIComponent(o.reference)}` : `/orders?q=${encodeURIComponent(o.customerName)}`} className={line}>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{o.customerName}</span>
                  <span className="block truncate text-[13px] text-muted">{[o.reference, o.city, formatDate(`${o.orderedOn}T12:00:00`)].filter(Boolean).join(", ")}</span>
                </span>
                <span className="shrink-0 text-right">
                  <span className="block font-medium tabular-nums">{money(o.total, o.currency, mixed)}</span>
                  <StatusBadge status={o.status} />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

function RecentProducts({ data: { products }, mixed }: { data: DashboardData; mixed: boolean }) {
  const tr = useT();
  return (
    <Panel title={tr("Recent products")} link={products.length ? { label: "All products", href: "/products" } : undefined}>
      {products.length === 0 ? (
        <Empty title={tr("No products yet")} text={tr("Every STORAVID tool starts from a saved product.")}><Button asChild variant="outline"><Link href="/products/new">{tr("Add product")}</Link></Button></Empty>
      ) : (
        <ul>
          {products.slice(0, 5).map((p, i) => (
            <li key={p.id}>
              <Link href={`/products/${p.id}`} className={line}>
                <ProductImage product={p} seed={i} className="size-10 shrink-0 rounded-field" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{p.name}</span>
                  <span className="block truncate text-[13px] text-muted">{money(p.price, p.currency, mixed)}{p.isDemo ? tr(", sample") : ""}</span>
                </span>
                <StatusBadge status={p.status} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

function recentVideos({ products, projects, videos, jobs }: DashboardData) {
  const product = (id: string) => products.find((p) => p.id === id)?.name ?? "Deleted product";
  const status = (id: string) => {
    const job = jobs.find((j) => j.projectId === id);
    return !job ? "Draft" : job.errorCode === "provider_not_configured" ? "Not generated" : job.status === "queued" ? "Pending" : job.status;
  };
  return [
    ...projects.map((p) => ({ id: p.id, title: p.title, kind: videoTypes.find((t) => t.id === p.videoType)?.label ?? "UGC video", product: product(p.productId), date: p.createdAt, status: status(p.id), href: `/ugc-studio?product=${p.productId}` })),
    ...videos.map((v) => ({ id: v.id, title: v.title, kind: "Product video", product: product(v.productId), date: v.createdAt, status: status(v.id), href: `/video-studio?product=${v.productId}` })),
  ].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
}

function RecentVideos({ data }: { data: DashboardData }) {
  const tr = useT();
  const videos = recentVideos(data);
  const hasProduct = data.products.length > 0;
  return (
    <Panel title={tr("Recent video projects")}>
      {videos.length === 0 ? (
        <Empty title={tr("No video projects yet")} text={hasProduct ? tr("Pick a product and plan your first video. It will be saved here.") : tr("Add a product first, then plan a video for it.")}>
          <Button asChild variant="outline"><Link href={hasProduct ? "/ugc-studio" : "/products/new"}>{hasProduct ? tr("Create UGC video") : tr("Add product")}</Link></Button>
        </Empty>
      ) : (
        <ul>
          {videos.map((v) => (
            <li key={v.id}>
              <Link href={v.href} className={line}>
                <span className="grid size-10 shrink-0 place-items-center rounded-field bg-canvas text-muted"><Film className="size-[18px]" /></span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{v.title}</span>
                  <span className="block truncate text-[13px] text-muted">{v.product}, {v.kind}</span>
                </span>
                <StatusBadge status={v.status} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
