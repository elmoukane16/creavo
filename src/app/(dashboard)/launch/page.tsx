import { LaunchFlow } from "@/components/launch/launch-flow";
import { PageHeader } from "@/components/shared/page-header";

export const metadata = { title: "AI Product Launch" };

export default function LaunchPage() {
  return (
    <>
      <PageHeader title="AI Product Launch" description="Start with product photos. Finish with a saved product, its marketing copy and a draft landing page." />
      <LaunchFlow />
    </>
  );
}
