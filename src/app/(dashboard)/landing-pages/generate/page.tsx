import { Generator } from "@/components/landing-generator/generator";

export const metadata = { title: "Generate a landing page" };

export default async function GeneratePage({ searchParams }: { searchParams: Promise<{ product?: string; store?: string }> }) {
  const { product = "", store = "" } = await searchParams;
  return <Generator key={`${product}${store}`} productId={product} storeId={store} />;
}
