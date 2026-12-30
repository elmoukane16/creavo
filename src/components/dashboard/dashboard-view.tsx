"use client";

import * as React from "react";
import Link from "next/link";
import { Banknote, Clapperboard, Film, ImageIcon, Package, Plus, RefreshCw, ShoppingBag, type LucideIcon } from "lucide-react";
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
import { cn, formatCurrency, formatDate, formatNumber } from "@/lib/utils";
import { NEW_ORDERS_EVENT } from "@/components/layout/notifications-menu";
import { BarSeries } from "./bar-series";

const card = "min-w-0 rounded-xl border border-line bg-white shadow-xs";
/** With several currencies in use, their codes are shown: XOF and XAF would otherwise read "F CFA" and "FCFA". */
function money(value: number, currency: string, mixed: boolean) {
  if (!mixed) return formatCurrency(value, currency);
  return new Intl.NumberFormat("en-US", { style: "currency", currency, currencyDisplay: "code", maximumFractionDigits: value % 1 === 0 ? 0 : 2 }).format(value);
}
/** From a billion up the full amount no longer fits a card, so it is shortened; the full one is in the tooltip. */
const headline = (value: number, currency: string, mixed: boolean) => value < 1e9 ? money(value, currency, mixed)
  : new Intl.NumberFormat("en-US", { style: "currency", currency, currencyDisplay: mixed ? "code" : "symbol", notation: "compact", maximumFractionDigits: 2 }).format(value);
const plural = (n: number, one: string, many = `${one}s`) => `${formatNumber(n)} ${n === 1 ? one : many}`;

const actions = [
  { label: "Add product", href: "/products/new", icon: Plus },
  { label: "Create UGC video", href: "/ugc-studio", icon: Clapperboard },
  { label: "Create image ad", href: "/image-studio", icon: ImageIcon },
  { label: "View orders", href: "/orders", icon: ShoppingBag },
];

export function DashboardView() {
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
      <nav aria-label="Quick actions" className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:gap-2.5">
        {actions.map((a, i) => (
          <Link
            key={a.href} href={a.href}
            className={cn(
              "inline-flex min-h-12 items-center justify-center gap-1.5 rounded-lg border px-1.5 text-xs font-medium whitespace-nowrap min-[360px]:gap-2 min-[360px]:px-2 min-[360px]:text-[13px] transition-colors sm:min-h-[42px] sm:px-4 sm:text-sm",
              i === 0 ? "border-accent-ink bg-accent-ink text-white hover:brightness-90" : "border-line bg-white hover:border-ink",
            )}
          >
            <a.icon className={cn("size-[18px] shrink-0", i > 0 && "text-accent-ink")} /> {a.label}
          </Link>
        ))}
      </nav>
      {error && !data ? (
        <section className={card} role="alert">
          <Empty title="Could not load your dashboard" text={error}><Button variant="outline" onClick={() => void refresh()}><RefreshCw /> Try again</Button></Empty>
        </section>
      ) : loading || !data ? <Loading /> : <Content data={data} />}
    </div>
  );
}

function Loading() {
  return (
    <div role="status" aria-label="Loading dashboard" className="space-y-5">
      <Skeleton className="h-32" />
      <div className="grid gap-5 lg:grid-cols-5"><Skeleton className="h-72 lg:col-span-3" /><Skeleton className="h-72 lg:col-span-2" /></div>
      <Skeleton className="h-64" />
    </div>
  );
}

function Empty({ title, text, children }: { title: string; text: string; children?: React.ReactNode }) {
  return (
    <div className="px-5 pt-2 pb-5 text-sm">
      <p className="font-semibold">{title}</p>
      <p className="mt-0.5 max-w-[46ch] text-muted">{text}</p>
      {children && <div className="mt-3.5">{children}</div>}
    </div>
  );
}

function Content({ data }: { data: DashboardData }) {
  const { products, orders } = data;
  const videos = data.assets.filter((a) => a.kind === "video" && a.status === "completed").length;
  const projects = data.projects.length + data.videos.length;
  const { toFulfil, revenue } = summarizeOrders(orders);
  // Each currency is counted on its own; amounts in different currencies are never added together.
  const mixed = new Set([...orders, ...products].map((x) => x.currency)).size > 1;
  const [main, ...others] = [...revenue].sort((a, b) => b.paidOrders - a.paidOrders);

  const stats: Stat[] = [
    { label: "Total products", icon: Package, href: "/products", value: formatNumber(products.length), hint: `${formatNumber(products.filter((p) => p.status === "active").length)} active` },
    { label: "Total orders", icon: ShoppingBag, href: "/orders", value: formatNumber(orders.length), hint: !orders.length ? "None yet" : toFulfil ? `${formatNumber(toFulfil)} to fulfil` : "All handled", urgent: toFulfil > 0 },
    { label: "Videos created", icon: Film, href: "/ugc-studio", value: formatNumber(videos), hint: projects ? plural(projects, "saved project") : "No projects yet" },
  ];
  if (main) {
    stats.push({
      label: "Revenue", icon: Banknote, href: "/orders", value: headline(main.total, main.currency, mixed), full: money(main.total, main.currency, mixed),
      hint: [`${plural(main.paidOrders, "order")} marked paid`, ...others.map((r) => `plus ${headline(r.total, r.currency, mixed)}`)].join(", "),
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
  return (
    <section aria-label="Overview" className={cn("grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line shadow-xs", stats.length === 4 ? "lg:grid-cols-4" : "sm:grid-cols-3")}>
      {stats.map((s, i) => (
        <Link key={s.label} href={s.href} className={cn("min-w-0 bg-white px-4 py-3.5 transition-colors hover:bg-canvas sm:px-5 sm:py-5", stats.length === 3 && i === 2 && "col-span-2 sm:col-span-1")}>
          <span className="flex items-center justify-between text-sm font-medium text-muted">{s.label}<s.icon className="hidden size-[18px] sm:block" /></span>
          <span title={s.full} className="mt-1 block truncate text-[clamp(1.0625rem,5.4vw,1.5rem)] leading-tight font-semibold tracking-tight tabular-nums sm:mt-2 sm:text-[28px]">{s.value}</span>
          <span className={cn("mt-0.5 block text-[13px]", s.urgent ? "font-semibold text-accent-ink" : "text-muted")}>{s.hint}</span>
        </Link>
      ))}
    </section>
  );
}

const count = (v: number) => plural(v, "order");
const compact = new Intl.NumberFormat("en-US", { notation: "compact" });

function Performance({ orders, mixed, published }: { orders: Order[]; mixed: boolean; published: boolean }) {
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
  const note = range === 90 ? "by week" : "by day";

  return (
    <section aria-labelledby="performance" className="space-y-4 pt-1">
      <div className="flex items-center justify-between gap-2 sm:gap-4">
        <h2 id="performance" className="font-semibold tracking-tight">Performance</h2>
        <div role="group" aria-label="Date range" className="flex rounded-lg bg-line/80 p-[3px]">
          {RANGES.map((r) => (
            <button
              key={r} type="button" aria-pressed={r === range} onClick={() => setRange(r)}
              className={cn("min-h-8 rounded-md px-1.5 text-[13px] font-medium whitespace-nowrap transition-colors pointer-coarse:min-h-11 min-[360px]:px-3 min-[360px]:text-sm sm:px-3.5", r === range ? "bg-white text-ink shadow-xs" : "text-muted hover:text-ink")}
            >{r} days</button>
          ))}
        </div>
      </div>

      <div className={cn("grid gap-4 sm:gap-5", paid.length > 0 && "lg:grid-cols-5")}>
        <div className={cn(card, paid.length > 0 && "lg:col-span-3")}>
          <h3 className="px-5 pt-5 text-sm font-semibold">Orders</h3>
          {current.length === 0 ? (
            orders.length > 0 ? <Empty title="No orders in this period" text="Choose a longer range to see earlier orders." />
              : published ? <Empty title="No orders yet" text="Your sales page is live. Share its link, and each order will show here on the day it arrives."><Button asChild variant="outline"><Link href="/landing-pages">Open Storefront</Link></Button></Empty>
                : <Empty title="No orders yet" text="Publish a sales page and share its link. Each order will show here on the day it arrives."><Button asChild variant="outline"><Link href="/landing-pages">Open Storefront</Link></Button></Empty>
          ) : (
            <div className="px-5 pb-4">
              <p className="mt-1 text-2xl font-semibold tracking-tight tabular-nums">{formatNumber(current.length)}</p>
              <p className="text-[13px] text-muted">{formatNumber(before)} in the {range} days before, shown {note}</p>
              <BarSeries data={orderBars} title={`Orders ${note}, last ${range} days`} color="fill-chart-orders" format={count} axis={formatNumber} />
            </div>
          )}
        </div>

        {paid.length > 0 && currency && (
          <div className={cn(card, "lg:col-span-2")}>
            <div className="flex items-center justify-between gap-3 px-5 pt-5">
              <h3 className="text-sm font-semibold">Revenue from paid orders</h3>
              {currencies.length > 1 && (
                <select aria-label="Currency" value={currency} onChange={(e) => setPicked(e.target.value)} className="-my-1 rounded-md border border-line bg-white px-2 py-1 text-[13px] pointer-coarse:min-h-11">
                  {currencies.map((c) => <option key={c}>{c}</option>)}
                </select>
              )}
            </div>
            {earned === 0 ? <Empty title="No paid orders in this period" text="Orders count here once you mark them paid." /> : (
              <div className="px-5 pb-4">
                <p className="mt-1 truncate text-2xl font-semibold tracking-tight tabular-nums">{money(earned, currency, mixed)}</p>
                <p className="text-[13px] text-muted">By order date, shown {note}</p>
                <BarSeries data={revenueBars} title={`Paid revenue in ${currency} ${note}, last ${range} days`} color="fill-chart-revenue" format={(v) => money(v, currency, mixed)} axis={(v) => compact.format(v)} />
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
  const n = (s: OrderStatus) => orders.filter((o) => o.status === s).length;
  const ended = (["returned", "cancelled", "refunded"] as const).filter((s) => n(s) > 0).map((s) => `${formatNumber(n(s))} ${s}`).join(", ");
  return (
    <section aria-labelledby="stages" className={cn(card, "px-3 py-4 min-[360px]:px-4 sm:px-5 sm:py-[18px]")}>
      <div className="flex flex-wrap justify-between gap-x-4 gap-y-1">
        <h3 id="stages" className="text-sm font-semibold">Where your orders stand</h3>
        {(n("pending") > 0 || ended) && (
          <p className="text-[13px] text-muted">
            {n("pending") > 0 && <strong className="font-semibold text-accent-ink">{formatNumber(n("pending"))} to confirm by phone</strong>}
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
              <span aria-hidden className={cn("absolute top-0 left-0 size-3 rounded-full border-2", call ? "border-accent-ink bg-accent-ink ring-4 ring-accent-soft" : total ? "border-ink bg-ink" : "border-mist bg-white")} />
              <span className="block text-lg leading-tight font-semibold tracking-tight tabular-nums sm:text-xl">{formatNumber(total)}</span>
              <span className={cn("block text-[10px] capitalize min-[360px]:text-[11px] sm:text-[13px]", call ? "font-semibold text-accent-ink" : "text-muted")}>{status}</span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function Panel({ title, link, className, children }: { title: string; link?: { label: string; href: string }; className?: string; children: React.ReactNode }) {
  return (
    <section className={cn(card, "pb-1.5", className)}>
      <div className="flex items-center justify-between gap-3 px-5 pt-4 pb-1.5">
        <h3 className="text-sm font-semibold">{title}</h3>
        {link && <Link href={link.href} className="-my-3 py-3 text-[13px] text-muted underline decoration-line underline-offset-4 transition-colors hover:text-ink hover:decoration-ink">{link.label}</Link>}
      </div>
      {children}
    </section>
  );
}

const line = "flex items-center gap-3 px-5 py-2.5 text-sm transition-colors hover:bg-canvas";

function RecentOrders({ orders, mixed }: { orders: Order[]; mixed: boolean }) {
  return (
    <Panel title="Recent orders" link={orders.length ? { label: "All orders", href: "/orders" } : undefined} className="lg:col-span-2 xl:col-span-1">
      {orders.length === 0 ? (
        <p className="px-5 pt-2 pb-5 text-sm text-muted">Your five latest orders will be listed here. Sold one by phone? <Link href="/orders" className="font-medium text-ink underline underline-offset-4">Add it yourself</Link>.</p>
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
  return (
    <Panel title="Recent products" link={products.length ? { label: "All products", href: "/products" } : undefined}>
      {products.length === 0 ? (
        <Empty title="No products yet" text="Every STORAVID tool starts from a saved product."><Button asChild variant="outline"><Link href="/products/new">Add product</Link></Button></Empty>
      ) : (
        <ul>
          {products.slice(0, 5).map((p, i) => (
            <li key={p.id}>
              <Link href={`/products/${p.id}`} className={line}>
                <ProductImage product={p} seed={i} className="size-10 shrink-0 rounded-lg" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{p.name}</span>
                  <span className="block truncate text-[13px] text-muted">{money(p.price, p.currency, mixed)}{p.isDemo ? ", sample" : ""}</span>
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
  const videos = recentVideos(data);
  const hasProduct = data.products.length > 0;
  return (
    <Panel title="Recent video projects">
      {videos.length === 0 ? (
        <Empty title="No video projects yet" text={hasProduct ? "Pick a product and plan your first video. It will be saved here." : "Add a product first, then plan a video for it."}>
          <Button asChild variant="outline"><Link href={hasProduct ? "/ugc-studio" : "/products/new"}>{hasProduct ? "Create UGC video" : "Add product"}</Link></Button>
        </Empty>
      ) : (
        <ul>
          {videos.map((v) => (
            <li key={v.id}>
              <Link href={v.href} className={line}>
                <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-canvas text-muted"><Film className="size-[18px]" /></span>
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
