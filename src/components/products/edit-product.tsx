"use client";

import Link from "next/link";
import { PackageX } from "lucide-react";
import { useT } from "@/lib/i18n/use-t";
import { Button } from "@/components/ui/button";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { useProduct } from "@/lib/products/use-products";
import { ProductWizard } from "./product-wizard";

export function EditProduct({ id }: { id: string }) {
  const tr = useT();
  const { product, error, loading } = useProduct(id);

  if (loading) return <div role="status" aria-label={tr("Loading")}><Skeleton className="mb-6 h-10 w-64" /><Skeleton className="mx-auto h-96 max-w-3xl" /></div>;
  if (error || !product) {
    return (
      <>
      <Breadcrumbs items={[{ label: "Products", href: "/products" }, { label: "Not found" }]} />
      <Card>
        <EmptyState icon={PackageX} title={tr("Product not found")} description={tr(error) ?? tr("It may have been deleted, or it is stored in a different browser.")}>
          <Button asChild variant="outline"><Link href="/products">{tr("Back to products")}</Link></Button>
        </EmptyState>
      </Card>
      </>
    );
  }
  return (
    <>
      <Breadcrumbs items={[{ label: "Products", href: "/products" }, { label: product.name, href: `/products/${id}` }, { label: "Edit" }]} />
      <PageHeader title={tr("Edit product")} description={tr("Changes apply to every tool that uses this product.")} />
      <ProductWizard product={product} />
    </>
  );
}