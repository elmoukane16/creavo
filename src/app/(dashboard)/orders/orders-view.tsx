"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import { Search, ShoppingBag } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { SegmentedFilter } from "@/components/ui/tabs";
import { Table, Td, Th } from "@/components/ui/table";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import type { Order } from "@/lib/data/orders";
import { formatCurrency, formatDate } from "@/lib/utils";

type Filter = "all" | Order["status"];

export function OrdersView({ orders }: { orders: Order[] }) {
  const [filter, setFilter] = React.useState<Filter>("all");
  const linked = useSearchParams().get("q") ?? "";
  const [q, setQ] = React.useState(linked);
  React.useEffect(() => setQ(linked), [linked]);
  const rows = orders.filter((o) => (filter === "all" || o.status === filter) && `${o.id} ${o.customer} ${o.email}`.toLowerCase().includes(q.toLowerCase()));

  return (
    <Card>
      <div className="flex flex-col gap-3 border-b border-line p-4 lg:flex-row lg:items-center lg:justify-between">
        <SegmentedFilter<Filter>
          value={filter} onChange={setFilter}
          options={[{ value: "all", label: "All" }, { value: "Pending", label: "Pending" }, { value: "Processing", label: "Processing" }, { value: "Shipped", label: "Shipped" }, { value: "Delivered", label: "Delivered" }, { value: "Refunded", label: "Refunded" }]}
        />
        <div className="relative lg:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search order, customer or email" className="pl-9" aria-label="Search orders" />
        </div>
      </div>
      {rows.length === 0 ? (
        <EmptyState icon={ShoppingBag} title="No orders match" description="Adjust the status filter or search term." />
      ) : (
        <Table>
          <thead><tr><Th>Order</Th><Th>Customer</Th><Th>Date</Th><Th>Store</Th><Th>Items</Th><Th>Payment</Th><Th>Status</Th><Th className="text-right">Total</Th></tr></thead>
          <tbody>
            {rows.map((o) => (
              <tr key={o.id} className="hover:bg-cream/40">
                <Td className="font-medium">{o.id}</Td>
                <Td><p>{o.customer}</p><p className="text-xs text-muted">{o.email}</p></Td>
                <Td className="text-muted">{formatDate(o.date)}</Td>
                <Td className="text-muted">{o.store}</Td>
                <Td>{o.items}</Td>
                <Td><StatusBadge status={o.payment} /></Td>
                <Td><StatusBadge status={o.status} /></Td>
                <Td className="text-right font-medium">{formatCurrency(o.total)}</Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </Card>
  );
}