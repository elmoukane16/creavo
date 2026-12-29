import { PageHeader } from "@/components/shared/page-header";
import { StudioWorkbench } from "@/components/studio/studio-workbench";
import { Field, OptionGroup } from "@/components/studio/option-group";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, Textarea } from "@/components/ui/input";
import { ProductSelect } from "@/components/studio/product-select";
import { copyTemplates } from "@/lib/data/studio";

export const metadata = { title: "AI Copywriter" };

export default function CopywriterPage() {
  return (
    <>
      <PageHeader title="AI Copywriter" description="Ad copy, product descriptions, emails and scripts that sound like your brand." />
      <StudioWorkbench
        kind="copy" submitLabel="Write copy" creditCost={2}
        outputIcon="copy" outputTitle="Your copy will appear here" outputHint="Select a format and tone, then add the key points to cover."
        controls={<>
          <Field label="Format"><Select name="format">{["Facebook ad", "Product description", "Email", "TikTok script", "Headline ideas"].map((f) => <option key={f}>{f}</option>)}</Select></Field>
          <ProductSelect />
          <Field label="Tone"><OptionGroup name="tone" options={[{ value: "warm", label: "Warm" }, { value: "premium", label: "Premium" }, { value: "playful", label: "Playful" }, { value: "direct", label: "Direct" }]} /></Field>
          <Field label="Language"><Select name="language">{["English", "French", "Arabic", "Spanish", "German"].map((l) => <option key={l}>{l}</option>)}</Select></Field>
          <Field label="Key points"><Textarea name="points" placeholder="Hand-glazed ceramic, free shipping over $75, 30-day returnsâ€¦" /></Field>
        </>}
      />
      <Card className="mt-10">
        <CardHeader><CardTitle>Popular templates</CardTitle></CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {copyTemplates.map((t) => (
            <div key={t.title} className="rounded-lg border border-line p-4 transition-colors hover:border-ink">
              <p className="text-sm font-medium">{t.title}</p>
              <p className="mt-1 text-xs text-muted">Used {t.uses} times</p>
            </div>
          ))}
        </CardContent>
      </Card>
    </>
  );
}