import { LegalDraft } from "@/components/auth/legal-draft";

export const metadata = { title: "Privacy Policy" };

export default function PrivacyPage() {
  return (
    <LegalDraft title="Privacy Policy">
      <p>How STORAVID handles data today:</p>
      <p>When you order from a seller's product page, your name, phone number and delivery address are stored for that seller so they can deliver your order. Contact the seller to have them removed. To stop fake orders, a scrambled form of your network address is kept with the order; it is not shown as an address. A merchant who turns on notifications receives them through their browser's push service, encrypted, with only the order number and amount.</p>
      <p>Products, images and projects you create are saved in your own browser. Clearing the browser data removes them.</p>
      <p>Where accounts are enabled, your email and password are sent to our authentication service, Supabase, and session cookies keep you signed in. AI usage on your account is recorded for credits and cost tracking.</p>
    </LegalDraft>
  );
}
