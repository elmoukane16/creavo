import { PageHeader } from "@/components/shared/page-header";
import { UgcStudio } from "@/components/ugc/ugc-studio";

export const metadata = { title: "AI UGC Studio" };

export default function UgcStudioPage() {
  return (
    <>
      <PageHeader title="AI UGC Studio" description="Create creator-style videos from a saved product: choose a creator, write the script, and generate when a provider is connected." />
      <UgcStudio />
    </>
  );
}