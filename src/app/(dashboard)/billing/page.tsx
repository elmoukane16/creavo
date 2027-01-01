import { Coins, Receipt, Sparkles } from "lucide-react";
import { T } from "@/lib/i18n/use-t";
import { BalanceSummary, HideForOwner } from "@/components/billing/owner-aware";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, Td, Th } from "@/components/ui/table";
import { plans } from "@/lib/data/billing";
import { supabaseEnabled } from "@/lib/supabase/env";
import { serverClient } from "@/lib/supabase/server";
import { formatDate, formatNumber } from "@/lib/utils";

export const metadata = { title: "Billing & Credits" };

interface Transaction { id: string; amount: number; description: string; created_at: string }
interface Usage { feature: string; status: string; credits_charged: number }

/** The signed-in user's own rows: Row Level Security allows reading nothing else. */
async function history() {
  if (!supabaseEnabled) return { transactions: [] as Transaction[], usage: [] as Usage[], failed: false };
  const db = await serverClient();
  const [transactions, usage] = await Promise.all([
    db.from("credit_transactions").select("id,amount,description,created_at").order("created_at", { ascending: false }).limit(100),
    db.from("ai_usage").select("feature,status,credits_charged"),
  ]);
  return {
    transactions: (transactions.data ?? []) as Transaction[],
    usage: (usage.data ?? []) as Usage[],
    failed: Boolean(transactions.error || usage.error),
  };
}

export default async function BillingPage() {
  const { transactions, usage, failed } = await history();
  const byTool = new Map<string, { generations: number; credits: number }>();
  for (const u of usage) {
    if (u.status !== "succeeded") continue;
    const entry = byTool.get(u.feature) ?? { generations: 0, credits: 0 };
    byTool.set(u.feature, { generations: entry.generations + 1, credits: entry.credits + u.credits_charged });
  }

  return (
    <>
      <PageHeader title="Billing & Credits" description="Your credit balance, credit history and usage." />
      {failed && <p role="alert" className="mb-6 text-sm text-danger"><T>{"Could not load your billing history. Reload the page to try again."}</T></p>}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle><T>{"Credit balance"}</T></CardTitle></CardHeader>
          <CardContent><BalanceSummary /></CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle><T>{"Usage by tool"}</T></CardTitle></CardHeader>
          <CardContent>
            {byTool.size === 0 ? (
              <EmptyState icon={Sparkles} title="No usage yet" description="Completed AI generations are counted here." />
            ) : (
              <ul className="divide-y divide-line">
                {[...byTool].map(([feature, t]) => (
                  <li key={feature} className="flex items-center justify-between gap-4 py-2.5 text-sm">
                    <span className="capitalize">{feature.replace(/[-_]/g, " ")}</span>
                    <span className="text-muted"><T values={{ n: t.generations, credits: t.credits }}>{"{n} generations · {credits} credits"}</T></span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="mt-10">
        <CardHeader><div><CardTitle><T>{"Credit history"}</T></CardTitle><CardDescription><T>{"Credits added, spent and refunded. These are credits, not money."}</T></CardDescription></div></CardHeader>
        <CardContent className="px-0 pb-0 pt-4">
          {transactions.length === 0 ? (
            <EmptyState icon={Coins} title="No credit activity yet" description="Every change to your balance will be listed here." />
          ) : (
            <Table>
              <thead><tr><Th><T>{"Date"}</T></Th><Th><T>{"Description"}</T></Th><Th className="text-right"><T>{"Credits"}</T></Th></tr></thead>
              <tbody>
                {transactions.map((t) => (
                  <tr key={t.id}>
                    <Td label="Date" className="text-muted">{formatDate(t.created_at)}</Td><Td label="Description">{t.description}</Td>
                    <Td label="Credits" className="text-right font-medium">{t.amount > 0 ? "+" : ""}{formatNumber(t.amount)}</Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card className="mt-10">
        <CardHeader><CardTitle><T>{"Payments and invoices"}</T></CardTitle></CardHeader>
        <CardContent><EmptyState icon={Receipt} title="No payments yet" description="Payments are not set up, so nothing has been charged and there are no invoices." /></CardContent>
      </Card>

      <HideForOwner>
        <h2 className="mb-1 mt-10 text-sm font-semibold"><T>{"Proposed plans"}</T></h2>
        <p className="mb-4 text-sm text-muted"><T>{"Not on sale yet. You cannot be charged for these."}</T></p>
        <div className="grid gap-5 md:grid-cols-3">
          {plans.map((p) => (
            <Card key={p.id} className="p-6">
              <h3 className="font-semibold"><T>{p.name}</T></h3>
              <p className="mt-3 text-3xl font-semibold tracking-tight">${p.price}<span className="text-sm font-normal text-muted"> <T>{"/ month"}</T></span></p>
              <p className="mt-2 text-sm text-muted"><T values={{ credits: p.credits }}>{"{credits} credits a month"}</T></p>
            </Card>
          ))}
        </div>
      </HideForOwner>
    </>
  );
}
