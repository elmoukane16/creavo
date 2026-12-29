import { ExternalLink, Plus, Wand2 } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, Td, Th } from "@/components/ui/table";
import { ProductSelect } from "@/components/studio/product-select";
import { landingPages } from "@/lib/data/studio";
import { formatNumber } from "@/lib/utils";
import { PageCanvas } from "./page-canvas";

export const metadata = { title: "Landing Page Builder" };

export default function LandingPagesPage() {
  return (
    <>
      <PageHeader
        title="Landing Page Builder"
        description="Assemble high-converting product pages from proven sections."
        actions={<><Button variant="outline" disabled title="Connect an AI provider to enable"><Wand2 /> Draft with AI</Button><Button><Plus /> New page</Button></>}
      />

      <div className="mb-8 max-w-md rounded-xl border border-line p-4"><ProductSelect label="Build a page for" /></div>

      <Card className="mb-8">
        <CardHeader><div><CardTitle>Your pages</CardTitle><CardDescription>Published and draft pages across stores</CardDescription></div></CardHeader>
        <CardContent className="px-0 pb-0 pt-4">
          <Table>
            <thead><tr><Th>Page</Th><Th>URL</Th><Th>Status</Th><Th className="text-right">Visits</Th><Th className="text-right">Conversion</Th></tr></thead>
            <tbody>
              {landingPages.map((l) => (
                <tr key={l.id} className="hover:bg-cream/40">
                  <Td className="font-medium">{l.name}</Td>
                  <Td className="text-muted"><span className="inline-flex items-center gap-1">{l.url}<ExternalLink className="size-3" /></span></Td>
                  <Td><StatusBadge status={l.status} /></Td>
                  <Td className="text-right">{l.visits ? formatNumber(l.visits) : "—"}</Td>
                  <Td className="text-right font-medium">{l.conversion ? `${l.conversion}%` : "—"}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </CardContent>
      </Card>

      <h2 className="mb-4 text-sm font-semibold">Editor — Pour-Over Set Offer</h2>
      <PageCanvas />
    </>
  );
}