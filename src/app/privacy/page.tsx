import { LegalDraft } from "@/components/auth/legal-draft";

export const metadata = { title: "Privacy Policy" };

export default function PrivacyPage() {
  return (
    <LegalDraft title="Privacy Policy">
      <p>How STORAVID handles data today:</p>
      <p>Products, images and projects you create are saved in your own browser. Clearing the browser data removes them.</p>
      <p>Where accounts are enabled, your email and password are sent to our authentication service, Supabase, and session cookies keep you signed in. AI usage on your account is recorded for credits and cost tracking.</p>
    </LegalDraft>
  );
}
