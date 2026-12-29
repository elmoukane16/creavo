import { ProductWorkspace } from "@/components/products/product-workspace";

export const metadata = { title: "Product workspace" };

export default async function ProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ProductWorkspace id={id} />;
}