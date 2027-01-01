import { ResearchDetail } from "./research-detail";

export const metadata = { title: "Product Research" };

export default async function ResearchDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ResearchDetail id={id} />;
}
