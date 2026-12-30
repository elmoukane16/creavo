"use client";

import Link from "next/link";
import {
  AlertTriangle, ArrowRight, Check, Circle, Clapperboard, Film, FolderOpen, ImageIcon, LayoutTemplate, Package, PenLine, Plus, RefreshCw, ShoppingBag, Sparkles,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, Td, Th } from "@/components/ui/table";
import { ActivityChart } from "@/components/shared/activity-chart";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { StatusBadge } from "@/components/shared/status-badge";
import { ProductImage } from "@/components/products/product-image";
import { useUser } from "@/components/providers/user-provider";
import { summarizeOrders } from "@/lib/commerce/summary";
import { activityByDay, useDashboard, type DashboardData } from "@/lib/dashboard/use-dashboard";
import { videoTypes } from "@/lib/ugc/options";
import { formatCurrency, formatDate, formatNumber } from "@/lib/utils";

const quick = [
  { label: "UGC video", hint: "Creator-style ads", href: "/ugc-studio", icon: Clapperboard },
  { label: "Product video", hint: "Cinematic short films", href: "/video-studio", icon: Film },
  { label: "Ad images", hint: "Photos and creatives", href: "/image-studio", icon: ImageIcon },
  { label: "Write copy", hint: "Ads, emails, pages", href: "/copywriter", icon: PenLine },
  { label: "Landing page", hint: "Build a product page", href: "/landing-pages", icon: LayoutTemplate },
];

interface Work { id: string; name: string; meta: string; kind: string; status: string; date: string; href: string }

function recentWork({ products, projects, jobs, assets, videos }: DashboardData): Work[] {
  const productName = (id: string) => products.find((p) => p.id === id)?.name ?? "Deleted product";
  const fromProjects = projects.map((p): Work => {
    const job = jobs.find((j) => j.projectId === p.id);
    const status = !job ? "Draft" : job.errorCode === "provider_not_configured" ? "Not generated" : job.status === "queued" ? "Pending" : job.status;
    return { id: p.id, name: p.title, meta: productName(p.productId), kind: videoTypes.find((t) => t.id === p.videoType)?.label ?? "UGC video", status, date: p.createdAt, href: `/ugc-studio?product=${p.productId}` };
  });
  const fromAssets = assets.filter((a) => !a.projectId).map((a): Work => ({
    id: a.id, name: a.title, meta: productName(a.productId), kind: a.kind.replace("-", " "), status: a.status, date: a.createdAt, href: `/products/${a.productId}`,
  }));
  const fromVideos = videos.map((v): Work => {
    const job = jobs.find((j) => j.projectId === v.id);
    const status = !job ? "Draft" : job.errorCode === "provider_not_configured" ? "Not generated" : job.status === "queued" ? "Pending" : job.status;
    return { id: v.id, name: v.title, meta: productName(v.productId), kind: "Product video", status, date: v.createdAt, href: `/video-studio?product=${v.productId}` };
  });
  return [...fromProjects, ...fromVideos, ...fromAssets].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
}

function Loading() {
  return (
    <div role="status" aria-label="Loading dashboard">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-32" />)}</div>
      <div className="mt-6 grid gap-6 lg:grid-cols-3"><Skeleton className="h-72 lg:col-span-2" /><Skeleton className="h-72" /></div>
    </div>
  );
}

export function DashboardView() {
  const user = useUser();
  const { data, error, loading, refresh } = useDashboard(user.id);

  return (
    <>
      <PageHeader
        title={`Welcome back, ${user.firstName}`}
        description="Your products, creative work and store activity in one place."
        actions={<>
          <Button asChild variant="outline"><Link href="/products/new"><Plus /> Add product</Link></Button>
          <Button asChild variant="accent"><Link href="/ugc-studio"><Sparkles /> Create with AI</Link></Button>
        </>}
      />
      {error ? (
        <Card><EmptyState icon={AlertTriangle} title="Could not load your dashboard" description={error}><Button variant="outline" onClick={() => void refresh()}><RefreshCw /> Try again</Button></EmptyState></Card>
      ) : loading || !data ? <Loading /> : <Content data={data} />}
    </>
  );
}

function Content({ data }: { data: DashboardData }) {
  const { products, assets, jobs, projects, orders } = data;
  const videos = assets.filter((a) => a.kind === "video" && a.status === "completed").length;
  const images = assets.filter((a) => a.kind === "image" && a.status === "completed").length;
  const active = products.filter((p) => p.status === "active").length;
  const notGenerated = jobs.filter((j) => j.status === "failed").length;
  const work = recentWork(data);
  const activity = activityByDay(data);
  const hasActivity = activity.some((d) => d.video + d.image + d.copy > 0);

  const steps = [
    { label: "Add your first product", done: products.length > 0, href: "/products/new" },
    { label: "Write and save a video script", done: data.scripts.length > 0, href: "/ugc-studio" },
    { label: "Create a UGC video project", done: projects.length > 0, href: "/ugc-studio" },
  ];
  const remaining = steps.filter((s) => !s.done).length;

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total products" value={formatNumber(products.length)} icon={Package} hint={`${active} active`} />
        <StatCard label="Generated videos" value={formatNumber(videos)} icon={Film} hint={notGenerated ? `${notGenerated} not generated` : "No provider connected"} />
        <StatCard label="Generated images" value={formatNumber(images)} icon={ImageIcon} hint={images ? "Saved to your products" : "No provider connected"} />
        <StatCard label="Total orders" value={formatNumber(orders.length)} icon={ShoppingBag} hint={orders.length ? `${summarizeOrders(orders).toFulfil} to fulfil` : "None recorded yet"} />
        <StatCard label="Paid revenue" value={summarizeOrders(orders).revenue.map((r) => formatCurrency(r.total, r.currency)).join(" · ") || "—"} hint="orders marked paid" />
        <StatCard label="Customers" value={formatNumber(data.customers.length)} hint="with a phone number" />
        <StatCard label="Published pages" value={formatNumber(data.pages.filter((p) => p.status === "published").length)} hint={`${data.pages.length} in total`} />
      </div>

      {remaining > 0 && (
        <Card className="mt-6">
          <CardHeader><div><CardTitle>Getting started</CardTitle><CardDescription>{steps.length - remaining} of {steps.length} done</CardDescription></div></CardHeader>
          <CardContent className="grid gap-3 md:grid-cols-3">
            {steps.map((s) => (
              <Link key={s.label} href={s.href} className="flex items-center gap-3 rounded-lg border border-line p-3 text-sm transition-colors hover:border-ink">
                <span className={s.done ? "grid size-6 shrink-0 place-items-center rounded-full bg-ink text-white" : "grid size-6 shrink-0 place-items-center rounded-full bg-cream text-muted"}>
                  {s.done ? <Check className="size-3.5" /> : <Circle className="size-3" />}
                </span>
                <span className={s.done ? "text-muted line-through" : "font-medium"}>{s.label}</span>
              </Link>
            ))}
          </CardContent>
        </Card>
      )}

      <section className="mt-6" aria-labelledby="quick-actions">
        <h2 id="quick-actions" className="mb-3 text-sm font-semibold">Quick actions</h2>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
          {quick.map((q) => (
            <Link key={q.href} href={q.href} className="group flex flex-col gap-5 rounded-xl border border-line bg-white p-4 transition-colors hover:border-ink">
              <q.icon className="size-5 text-accent" />
              <span>
                <span className="flex items-center justify-between text-sm font-medium">{q.label}<ArrowRight className="size-4 opacity-0 transition-opacity group-hover:opacity-100" /></span>
                <span className="mt-0.5 block text-xs text-muted">{q.hint}</span>
              </span>
            </Link>
          ))}
        </div>
      </section>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="min-w-0 lg:col-span-2">
          <CardHeader><div><CardTitle>Recent projects</CardTitle><CardDescription>Your latest creative work</CardDescription></div></CardHeader>
          <CardContent>
            {work.length === 0 ? (
              <EmptyState icon={FolderOpen} title="No projects yet" description={products.length ? "Create a video project for one of your products and it will appear here." : "Add a product first, then create videos, images and copy for it."}>
                <Button asChild variant="outline"><Link href={products.length ? "/ugc-studio" : "/products/new"}>{products.length ? "Open UGC Studio" : "Add product"}</Link></Button>
              </EmptyState>
            ) : (
              <ul className="divide-y divide-line">
                {work.map((w) => (
                  <li key={w.id}>
                    <Link href={w.href} className="flex items-center gap-3 py-3 transition-colors hover:bg-cream/40">
                      <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-cream"><Film className="size-4 text-muted" /></span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{w.name}</span>
                        <span className="block truncate text-xs text-muted">{w.meta} · {formatDate(w.date)}</span>
                      </span>
                      <Badge tone="outline" className="hidden capitalize sm:inline-flex">{w.kind}</Badge>
                      <StatusBadge status={w.status} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card className="min-w-0">
          <CardHeader><CardTitle>Your products</CardTitle><Link href="/products" className="text-sm text-muted hover:text-ink">View all</Link></CardHeader>
          <CardContent>
            {products.length === 0 ? (
              <EmptyState icon={Package} title="No products yet" description="Every STORAVID tool starts from a saved product.">
                <Button asChild variant="accent"><Link href="/products/new"><Plus /> Add product</Link></Button>
              </EmptyState>
            ) : (
              <ul className="space-y-3">
                {products.slice(0, 5).map((p, i) => (
                  <li key={p.id}>
                    <Link href={`/products/${p.id}`} className="flex items-center gap-3 rounded-lg p-1 transition-colors hover:bg-cream/60">
                      <ProductImage product={p} seed={i} className="size-11 shrink-0 rounded-lg" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{p.name}</span>
                        <span className="block text-xs text-muted">{formatCurrency(p.price, p.currency)}{p.isDemo ? " · Sample" : ""}</span>
                      </span>
                      <ArrowRight className="size-4 shrink-0 text-muted" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card className="min-w-0">
          <CardHeader><div><CardTitle>AI generation activity</CardTitle><CardDescription>Video jobs, images and scripts, last 14 days</CardDescription></div></CardHeader>
          <CardContent>
            {hasActivity ? <ActivityChart data={activity} /> : <EmptyState icon={Sparkles} title="No activity yet" description="Scripts you save and videos you request will be counted here." />}
          </CardContent>
        </Card>
        <Card className="min-w-0">
          <CardHeader>
            <div><CardTitle>Recent orders</CardTitle><CardDescription>The latest orders you recorded</CardDescription></div>
            <Link href="/orders" className="text-sm text-muted hover:text-ink">View all</Link>
          </CardHeader>
          <CardContent className="px-0 pb-0 pt-3">
            {orders.length === 0 ? (
              <EmptyState icon={ShoppingBag} title="No orders yet" description="Orders you record will appear here." />
            ) : (
              <Table>
                <thead><tr><Th>Order</Th><Th>Customer</Th><Th>Status</Th><Th className="text-right">Total</Th></tr></thead>
                <tbody>
                  {orders.slice(0, 5).map((o) => (
                    <tr key={o.id} className="hover:bg-cream/40">
                      <Td label="Order" className="font-medium"><Link href={o.reference ? `/orders?order=${encodeURIComponent(o.reference)}` : `/orders?q=${encodeURIComponent(o.customerName)}`} className="hover:underline">{o.reference || "—"}</Link></Td>
                      <Td label="Customer">{o.customerName}</Td><Td label="Status"><StatusBadge status={o.status} /></Td><Td label="Total" className="text-right font-medium">{formatCurrency(o.total, o.currency)}</Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}