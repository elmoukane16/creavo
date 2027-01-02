import { OffersEditor } from "@/components/offers/offers-editor";

export const metadata = { title: "Price and offers" };

export default async function OffersPage({ params }: { params: Promise<{ id: string; product: string }> }) {
  const { id, product } = await params;
  return <OffersEditor storeId={id} productId={product} />;
}
