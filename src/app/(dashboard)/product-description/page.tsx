import { PageHeader } from "@/components/shared/page-header";
import { StudioWorkbench } from "@/components/studio/studio-workbench";
import { Field, OptionGroup } from "@/components/studio/option-group";
import { ProductSelect } from "@/components/studio/product-select";
import { Textarea } from "@/components/ui/input";

export const metadata = { title: "AI Product Description" };

export default function ProductDescriptionPage() {
  return (
    <>
      <PageHeader title="AI Product Description" description="Generate store-ready descriptions from your saved product profile, in the right language and tone." />
      <StudioWorkbench
        kind="product-description" submitLabel="Write description" creditCost={2}
        outputIcon="description" outputTitle="Your description will appear here" outputHint="Choose a format and length. Features, benefits and market come from the product."
        controls={<>
          <ProductSelect />
          <Field label="Format"><OptionGroup name="format" options={[{ value: "story", label: "Storytelling" }, { value: "bullets", label: "Bullet points" }, { value: "seo", label: "SEO" }, { value: "short", label: "Short" }]} /></Field>
          <Field label="Length"><OptionGroup name="length" options={[{ value: "short", label: "Short" }, { value: "medium", label: "Medium" }, { value: "long", label: "Long" }]} defaultValue="medium" /></Field>
          <Field label="Extra instructions" hint="Optional"><Textarea name="notes" placeholder="Mention free delivery, avoid superlatives…" /></Field>
        </>}
      />
    </>
  );
}