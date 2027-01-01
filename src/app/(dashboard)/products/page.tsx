import Link from "next/link";
import { Database, Plus } from "lucide-react";
import { T } from "@/lib/i18n/use-t";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { ProductsView } from "@/components/products/products-view";
import { supabaseEnabled } from "@/lib/supabase/env";

export const metadata = { title: "Products" };

export default function ProductsPage() {
  return (
    <>
      <PageHeader
        title="Products"
        description="Create a product once and reuse it across every STORAVID tool."
        actions={<Button asChild variant="accent"><Link href="/products/new"><Plus /> <T>{"Add product"}</T></Link></Button>}
      />
      <p className="mb-6 flex items-start gap-2 text-xs text-muted">
        <Database className="mt-0.5 size-3.5 shrink-0" />
        {supabaseEnabled
          ? <T>{"Products are saved to your account and available on any device."}</T>
          : <T>{"Development mode: products are saved in this browser only. Connect Supabase to sync them across devices."}</T>}
      </p>
      <ProductsView />
    </>
  );
}