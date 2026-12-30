import { PageHeader } from "@/components/shared/page-header";
import { StudioWorkbench } from "@/components/studio/studio-workbench";
import { Field, OptionGroup } from "@/components/studio/option-group";
import { Select, Textarea } from "@/components/ui/input";
import { ProductSelect } from "@/components/studio/product-select";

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
          <Field label="Key points"><Textarea name="points" placeholder="Hand-glazed ceramic, free shipping over $75, 30-day returns…" /></Field>
        </>}
      />
    </>
  );
}