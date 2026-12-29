import { Suspense } from "react";
import { Download } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { Button } from "@/components/ui/button";
import { orders } from "@/lib/data/orders";
import { formatCurrency } from "@/lib/utils";
import { OrdersView } from "./orders-view";

export const metadata = { title: "Orders" };

export default function OrdersPage() {
  const paid = orders.filter((o) => o.payment === "Paid");
  const revenue = paid.reduce((s, o) => s + o.total, 0);
  return (
    <>
      <PageHeader title="Orders" description="Track payments and fulfilment across all stores." actions={<Button variant="outline"><Download /> Export CSV</Button>} />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total orders" value={String(orders.length)} hint="last 7 days" />
        <StatCard label="Paid revenue" value={formatCurrency(revenue)} delta={9.3} hint="vs last week" />
        <StatCard label="Avg. order value" value={formatCurrency(Math.round(revenue / paid.length))} delta={2.1} />
        <StatCard label="To fulfil" value={String(orders.filter((o) => ["Pending", "Processing"].includes(o.status)).length)} hint="pending or processing" />
      </div>
      <Suspense><OrdersView orders={orders} /></Suspense>
    </>
  );
}