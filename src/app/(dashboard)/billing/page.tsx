import { Check, Download, Sparkles } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Table, Td, Th } from "@/components/ui/table";
import { creditPacks, invoices, plans, usageByTool } from "@/lib/data/billing";
import { workspace } from "@/lib/data/account";
import { BalanceSummary, HideForOwner } from "@/components/billing/owner-aware";
import { cn, formatCurrency, formatDate, formatNumber } from "@/lib/utils";

export const metadata = { title: "Billing & Credits" };

export default function BillingPage() {
  const used = workspace.creditsTotal - workspace.creditsRemaining;
  return (
    <>
      <PageHeader title="Billing & Credits" description="Manage your plan, top up credits and download invoices." />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <div><CardTitle>Credit balance</CardTitle><CardDescription>Resets on Jan 1, 2027</CardDescription></div>
            <Badge tone="accent">{workspace.plan} plan</Badge>
          </CardHeader>
          <CardContent>
            <BalanceSummary>
            <p className="text-4xl font-semibold tracking-tight">{formatNumber(workspace.creditsRemaining)} <span className="text-base font-normal text-muted">/ {formatNumber(workspace.creditsTotal)}</span></p>
            <Progress value={(used / workspace.creditsTotal) * 100} className="mt-4" />
            <p className="mt-2 text-xs text-muted">{formatNumber(used)} credits used this cycle</p>
            </BalanceSummary>
            <div className="mt-6 space-y-3">
              {usageByTool.map((u) => (
                <div key={u.tool} className="flex items-center gap-3 text-sm">
                  <span className="w-44 shrink-0 truncate">{u.tool}</span>
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-cream"><div className="h-full rounded-full bg-ink" style={{ width: `${u.share}%` }} /></div>
                  <span className="w-12 text-right text-muted">{u.credits}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <HideForOwner>
        <Card>
          <CardHeader><div><CardTitle>Top up credits</CardTitle><CardDescription>One-time packs, never expire</CardDescription></div></CardHeader>
          <CardContent className="space-y-3">
            {creditPacks.map((p) => (
              <button key={p.id} className="flex w-full items-center justify-between rounded-lg border border-line p-3.5 text-left transition-colors hover:border-ink">
                <span className="flex items-center gap-2 text-sm font-medium"><Sparkles className="size-4 text-accent" />{formatNumber(p.credits)} credits {p.tag && <Badge tone="accent">{p.tag}</Badge>}</span>
                <span className="text-sm font-semibold">{formatCurrency(p.price)}</span>
              </button>
            ))}
          </CardContent>
        </Card>
        </HideForOwner>
      </div>

      <HideForOwner>
      <h2 className="mb-4 mt-10 text-sm font-semibold">Plans</h2>
      <div className="grid gap-5 md:grid-cols-3">
        {plans.map((p) => (
          <Card key={p.id} className={cn("flex flex-col p-6", p.highlight && "border-ink")}>
            <div className="flex items-center justify-between"><h3 className="font-semibold">{p.name}</h3>{p.current && <Badge tone="dark">Current</Badge>}</div>
            <p className="mt-3 text-3xl font-semibold tracking-tight">${p.price}<span className="text-sm font-normal text-muted"> / month</span></p>
            <ul className="my-5 flex-1 space-y-2.5 text-sm">
              {p.features.map((f) => <li key={f} className="flex items-center gap-2"><Check className="size-4 text-accent" />{f}</li>)}
            </ul>
            <Button variant={p.current ? "outline" : "default"} disabled={p.current}>{p.current ? "Your plan" : `Switch to ${p.name}`}</Button>
          </Card>
        ))}
      </div>
      </HideForOwner>

      <Card className="mt-10">
        <CardHeader><CardTitle>Invoices</CardTitle></CardHeader>
        <CardContent className="px-0 pb-0 pt-4">
          <Table>
            <thead><tr><Th>Invoice</Th><Th>Date</Th><Th>Description</Th><Th>Status</Th><Th className="text-right">Amount</Th><Th><span className="sr-only">Download</span></Th></tr></thead>
            <tbody>
              {invoices.map((i) => (
                <tr key={i.id}>
                  <Td className="font-medium">{i.id}</Td><Td className="text-muted">{formatDate(i.date)}</Td><Td>{i.description}</Td>
                  <Td><StatusBadge status={i.status} /></Td><Td className="text-right font-medium">{formatCurrency(i.amount)}</Td>
                  <Td className="text-right"><Button variant="ghost" size="sm" aria-label={`Download ${i.id}`}><Download /></Button></Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </CardContent>
      </Card>
    </>
  );
}