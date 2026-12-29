import { PageHeader } from "@/components/shared/page-header";
import { VideoStudio } from "@/components/video/video-studio";

export const metadata = { title: "AI Product Video Studio" };

export default function VideoStudioPage() {
  return (
    <>
      <PageHeader title="Product Video Studio" description="Storyboard short product videos from your saved photos and details, then generate when a provider is connected." />
      <VideoStudio />
    </>
  );
}