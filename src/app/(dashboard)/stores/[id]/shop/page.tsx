import { ShopBuilder } from "@/components/shop-builder/shop-builder";

export const metadata = { title: "Build shop" };

export default async function ShopBuilderPage({ params }: { params: Promise<{ id: string }> }) {
  return <ShopBuilder storeId={(await params).id} />;
}
