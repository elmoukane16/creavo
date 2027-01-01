"use client";

import * as React from "react";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, Td, Th } from "@/components/ui/table";
import type { usageReport } from "@/lib/server/supabase";

type Report = Awaited<ReturnType<typeof usageReport>>;

const usd = (n: number) => `$${n.toFixed(2)}`;
const messages: Record<number, string> = {
  401: "Sign in with the owner account to see this page.",
  403: "This page is for the owner account only.",
};

export function OwnerUsage() {
  const [report, setReport] = React.useState<Report | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    fetch("/api/owner/usage", { cache: "no-store" })
      .then(async (r) => {
        if (r.ok) setReport((await r.json()) as Report);
        else setError(messages[r.status] ?? "Usage data is not available. Check that accounts and the database are set up.");
      })
      .catch(() => setError("Could not load usage data."));
  }, []);

  const header = <PageHeader title="AI usage" description="What the AI tools have consumed across the platform." />;
  if (error || !report) return <>{header}<p role="status" className="rounded-field bg-cream p-4 text-sm">{error ?? "Loading…"}</p></>;

  const count = (features?: string[]) =>
    report.summary.filter((r) => !features || features.includes(r.feature)).reduce((sum, r) => sum + Number(r.generations), 0);
  const cost = report.summary.reduce((sum, r) => sum + Number(r.estimated_cost_usd ?? 0), 0);
  const uncosted = report.summary.reduce((sum, r) => sum + Number(r.uncosted), 0);
  const failed = report.summary.reduce((sum, r) => sum + Number(r.failed), 0);
  const stats = [
    { label: "Credit status", value: "UNLIMITED" },
    { label: "Registered users", value: Number(report.stats.users) },
    { label: "Products", value: Number(report.stats.products) },
    { label: "UGC and video projects", value: Number(report.stats.ugc_projects), note: "Saved in the database" },
    { label: "Credits used by members", value: Number(report.stats.credits_spent) },
    { label: "Credits granted", value: Number(report.stats.credits_granted) },
    { label: "AI generations", value: count() },
    { label: "Image generations", value: count(["image"]) },
    { label: "Video generations", value: count(["ugc-video", "product-video"]) },
    { label: "Failed requests", value: failed },
    { label: "Estimated provider cost", value: usd(cost), note: uncosted ? `${uncosted} without a cost figure` : undefined },
  ];

  return (
    <>
      {header}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {stats.map((s) => (
          <Card key={s.label} className="p-5">
            <p className="text-sm text-muted">{s.label}</p>
            <p className="mt-2 text-2xl font-semibold tracking-tight">{s.value}</p>
            {s.note && <p className="mt-1 text-xs text-muted">{s.note}</p>}
          </Card>
        ))}
      </div>

      <Card className="mt-8">
        <CardHeader><CardTitle>Credit transactions (latest 50)</CardTitle></CardHeader>
        <CardContent className="px-0 pb-0 pt-4">
          {report.transactions.length === 0 ? (
            <p className="px-6 pb-6 text-sm text-muted">No credits have been granted or spent yet.</p>
          ) : (
            <Table>
              <thead><tr><Th>Date</Th><Th>User</Th><Th>Type</Th><Th>Description</Th><Th className="text-right">Amount</Th></tr></thead>
              <tbody>
                {report.transactions.map((c) => (
                  <tr key={c.id}>
                    <Td label="Date" className="text-muted">{new Date(c.created_at).toLocaleString()}</Td>
                    <Td label="User" className="font-mono text-xs">{c.user_id.slice(0, 8)}</Td><Td label="Type">{c.transaction_type}</Td><Td label="Description">{c.description}</Td>
                    <Td label="Amount" className="text-right">{c.amount}</Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card className="mt-8">
        <CardHeader><CardTitle>Usage history (latest 50)</CardTitle></CardHeader>
        <CardContent className="px-0 pb-0 pt-4">
          {report.history.length === 0 ? (
            <p className="px-6 pb-6 text-sm text-muted">No AI requests have been recorded yet.</p>
          ) : (
            <Table>
              <thead><tr><Th>Date</Th><Th>Feature</Th><Th>Provider</Th><Th>Status</Th><Th className="text-right">Credits</Th><Th className="text-right">Est. cost</Th></tr></thead>
              <tbody>
                {report.history.map((h) => (
                  <tr key={h.id}>
                    <Td label="Date" className="text-muted">{new Date(h.created_at).toLocaleString()}</Td>
                    <Td label="Feature">{h.feature}</Td><Td label="Provider">{h.provider}</Td><Td label="Status">{h.status}</Td>
                    <Td label="Credits" className="text-right">{h.unlimited ? "Unlimited" : h.credits_charged}</Td>
                    <Td label="Est. cost" className="text-right">{h.estimated_cost_usd === null ? "Not reported" : usd(Number(h.estimated_cost_usd))}</Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </CardContent>
      </Card>
    </>
  );
}
