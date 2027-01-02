import { Generator } from "@/components/landing-generator/generator";

export const metadata = { title: "Generate a landing page" };

export default async function GeneratePage({ searchParams }: { searchParams: Promise<{ product?: string; store?: string; page?: string }> }) {
  const { product = "", store = "", page = "" } = await searchParams;
  return <Generator key={`${product}${store}${page}`} productId={product} storeId={store} pageId={page} />;
}
