import { LayoutTemplate, Plus, Wand2 } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ProductSelect } from "@/components/studio/product-select";
import { PageCanvas } from "./page-canvas";

export const metadata = { title: "Landing Page Builder" };

export default function LandingPagesPage() {
  return (
    <>
      <PageHeader
        title="Landing Page Builder"
        description="Assemble high-converting product pages from proven sections."
        actions={<><Button variant="outline" disabled title="Connect an AI provider to enable"><Wand2 /> Draft with AI</Button><Button disabled title="Publishing pages is not available yet"><Plus /> New page</Button></>}
      />

      <div className="mb-8 max-w-md rounded-xl border border-line p-4"><ProductSelect label="Build a page for" /></div>

      <Card className="mb-8">
        <EmptyState icon={LayoutTemplate} title="No landing pages yet" description="Saving and publishing pages is not available yet." />
      </Card>

      <h2 className="mb-4 text-sm font-semibold">Layout preview — not saved</h2>
      <PageCanvas />
    </>
  );
}