"use client";

import * as React from "react";
import Link from "next/link";
import { AlertTriangle, Search, Trash2, Users } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, Td, Th } from "@/components/ui/table";
import { listOrders, listStores } from "@/lib/commerce/repository";
import { summarizeOrders } from "@/lib/commerce/summary";
import { useList } from "@/lib/commerce/use-list";
import { deleteCustomer, listCustomers } from "@/lib/storefront/repository";
import type { Customer } from "@/lib/storefront/types";
import { formatCurrency, formatDate } from "@/lib/utils";

export function CustomersView() {
  const { items: customers, error, refresh } = useList(listCustomers);
  const { items: orders } = useList(listOrders);
  const { items: stores } = useList(listStores);
  const [q, setQ] = React.useState("");
  const [toDelete, setToDelete] = React.useState<Customer | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [deleteError, setDeleteError] = React.useState<string | null>(null);

  async function confirmDelete() {
    if (!toDelete) return;
    setBusy(true);
    setDeleteError(null);
    try {
      await deleteCustomer(toDelete.id);
      setToDelete(null);
      await refresh();
    } catch (e) {
      setDeleteError(e instanceof Error ? e.message : "Could not delete the customer.");
    } finally { setBusy(false); }
  }
  const rows = (customers ?? []).filter((c) => `${c.name} ${c.phone} ${c.city}`.toLowerCase().includes(q.toLowerCase()));

  return (
    <>
      <PageHeader title="Customers" description="Everyone with a phone number who has ordered from you." />
      {error ? (
        <Card><EmptyState icon={AlertTriangle} title="Could not load your customers" description={error}><Button variant="outline" onClick={() => void refresh()}>Try again</Button></EmptyState></Card>
      ) : customers === null || orders === null ? (
        <Skeleton className="h-64" />
      ) : customers.length === 0 ? (
        <Card><EmptyState icon={Users} title="No customers yet" description="They are added automatically when an order includes a phone number." /></Card>
      ) : (
        <Card>
          <div className="border-b border-line p-4">
            <div className="relative sm:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, phone or city" className="pl-9" aria-label="Search customers" />
            </div>
          </div>
          {rows.length === 0 ? (
            <EmptyState icon={Users} title="No customers match" description="Try another search." />
          ) : (
            <Table>
              <thead><tr><Th>Customer</Th><Th>City</Th><Th>Address</Th><Th>Since</Th><Th>Store</Th><Th>Orders</Th><Th className="text-right">Paid</Th><Th><span className="sr-only">Actions</span></Th></tr></thead>
              <tbody>
                {rows.map((c) => {
                  // Matched the way the database matches them: by the digits of the phone number.
                  const key = c.phone.replace(/\D/g, "");
                  const own = orders.filter((o) => o.customerContact.replace(/\D/g, "") === key);
                  return (
                    <tr key={c.id} className="hover:bg-cream/40">
                      <Td label="Customer"><p className="font-medium">{c.name}</p><p className="text-xs text-muted">{c.phone}</p></Td>
                      <Td label="City">{c.city || "—"}</Td>
                      <Td label="Address" className="max-w-60 text-muted">{c.address || "—"}</Td>
                      <Td label="Since" className="text-muted">{formatDate(c.createdAt)}</Td>
                      <Td label="Store" className="text-muted">{[...new Set(own.flatMap((o) => stores?.find((s) => s.id === o.storeId)?.name ?? []))].join(", ") || "—"}</Td>
                      <Td label="Orders">{own.length === 0 ? "0" : <Link href={`/orders?q=${encodeURIComponent(own[0].customerContact)}`} className="font-medium underline">{own.length}</Link>}</Td>
                      <Td label="Paid" className="text-right font-medium">{summarizeOrders(own).revenue.map((r) => formatCurrency(r.total, r.currency)).join(" · ") || "—"}</Td>
                      <Td className="text-right"><Button variant="ghost" size="sm" aria-label={`Delete customer ${c.name}`} onClick={() => { setDeleteError(null); setToDelete(c); }}><Trash2 /></Button></Td>
                    </tr>
                  );
                })}
              </tbody>
            </Table>
          )}
        </Card>
      )}
      <ConfirmDialog
        open={toDelete !== null} title="Delete this customer?" description={`${toDelete?.name} is removed from your customer list. Their orders are kept until you delete them.`}
        busy={busy} error={deleteError} onConfirm={() => void confirmDelete()} onCancel={() => setToDelete(null)}
      />
    </>
  );
}
