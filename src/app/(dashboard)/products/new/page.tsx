import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { PageHeader } from "@/components/shared/page-header";
import { ProductWizard } from "@/components/products/product-wizard";

export const metadata = { title: "Add product" };

export default function NewProductPage() {
  return (
    <>
      <Breadcrumbs items={[{ label: "Products", href: "/products" }, { label: "Add product" }]} />
      <PageHeader title="Add product" description="Four quick steps to a product you can sell in your shops and landing pages." />
      <ProductWizard />
    </>
  );
}