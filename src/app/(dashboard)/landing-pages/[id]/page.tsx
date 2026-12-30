import { PageEditor } from "./page-editor";

export const metadata = { title: "Edit page" };

export default async function EditLandingPage({ params }: { params: Promise<{ id: string }> }) {
  return <PageEditor id={(await params).id} />;
}
