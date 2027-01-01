import { T } from "@/lib/i18n/use-t";
import { AdMaker } from "@/components/studio/ad-maker";
import { PageHeader } from "@/components/shared/page-header";
import { StudioWorkbench } from "@/components/studio/studio-workbench";
import { Field, OptionGroup } from "@/components/studio/option-group";
import { RecentImages } from "@/components/studio/recent-assets";
import { Input, Select, Textarea } from "@/components/ui/input";
import { ProductSelect } from "@/components/studio/product-select";

export const metadata = { title: "Image Studio" };

export default function ImageStudioPage() {
  return (
    <>
      <PageHeader title="Image Studio" description="Make ads from your own product photos." />
      <AdMaker />
      <h2 className="mb-1 mt-10 text-sm font-semibold"><T>{"AI image generation"}</T></h2>
      <p className="mb-4 text-sm text-muted"><T>{"No image AI is connected yet, so these controls cannot create pictures."}</T></p>
      <StudioWorkbench
        kind="image" submitLabel="Generate images" creditCost={6}
        outputIcon="image" outputTitle="Your images will appear here" outputHint="Describe a scene or pick a preset to create variations."
        aspect="aspect-square"
        controls={<>
          <ProductSelect />
          <Field label="Reference photo" hint="Optional"><Input type="file" name="reference" accept="image/*" className="h-auto py-2 file:mr-3 file:rounded-md file:border-0 file:bg-cream file:px-3 file:py-1 file:text-sm" /></Field>
          <Field label="Preset"><OptionGroup name="preset" options={[{ value: "studio", label: "White studio" }, { value: "lifestyle", label: "Lifestyle" }, { value: "ad", label: "Ad creative" }, { value: "banner", label: "Banner" }]} /></Field>
          <Field label="Prompt"><Textarea name="prompt" placeholder="A cedar candle on a walnut table beside a window, soft winter light…" /></Field>
          <Field label="Aspect ratio"><OptionGroup name="ratio" options={[{ value: "1:1", label: "1:1" }, { value: "4:5", label: "4:5" }, { value: "16:9", label: "16:9" }]} /></Field>
          <Field label="Variations"><OptionGroup name="count" options={[{ value: "1", label: "1" }, { value: "4", label: "4" }, { value: "8", label: "8" }]} defaultValue="4" /></Field>
        </>}
      />
      <h2 className="mb-4 mt-10 text-sm font-semibold"><T>{"Recent image sets"}</T></h2>
      <RecentImages />
    </>
  );
}