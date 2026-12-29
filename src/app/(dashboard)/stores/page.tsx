import { ExternalLink, Globe, Plus } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { stores } from "@/lib/data/stores";
import { formatCurrency } from "@/lib/utils";

export const metadata = { title: "My Stores" };

export default function StoresPage() {
  return (
    <>
      <PageHeader title="My Stores" description="Every storefront connected to your CREATIVO workspace." actions={<Button><Plus /> Create store</Button>} />
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {stores.map((s) => (
          <Card key={s.id} className="flex flex-col p-5">
            <div className="flex items-start justify-between">
              <span className="grid size-11 place-items-center rounded-xl bg-ink text-base font-semibold text-white">{s.name[0]}</span>
              <StatusBadge status={s.status} />
            </div>
            <h2 className="mt-4 text-lg font-semibold tracking-tight">{s.name}</h2>
            <p className="mt-1 flex items-center gap-1.5 text-sm text-muted"><Globe className="size-3.5" />{s.domain}</p>
            <dl className="mt-5 grid grid-cols-3 gap-3 border-t border-line pt-4 text-sm">
              <div><dt className="text-xs text-muted">Products</dt><dd className="mt-0.5 font-semibold">{s.products}</dd></div>
              <div><dt className="text-xs text-muted">Orders 30d</dt><dd className="mt-0.5 font-semibold">{s.orders30d}</dd></div>
              <div><dt className="text-xs text-muted">Revenue 30d</dt><dd className="mt-0.5 font-semibold">{formatCurrency(s.revenue30d, s.currency)}</dd></div>
            </dl>
            <div className="mt-5 flex gap-2">
              <Button variant="outline" size="sm" className="flex-1">Manage</Button>
              <Button variant="ghost" size="sm" aria-label={`Visit ${s.name}`}><ExternalLink /></Button>
            </div>
          </Card>
        ))}
        <button className="flex min-h-56 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-line text-sm text-muted transition-colors hover:border-ink hover:text-ink">
          <span className="grid size-10 place-items-center rounded-full bg-cream"><Plus className="size-4" /></span>
          Connect another store
        </button>
      </div>
    </>
  );
}