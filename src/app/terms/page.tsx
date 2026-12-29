import { LegalDraft } from "@/components/auth/legal-draft";

export const metadata = { title: "Terms of Service" };

export default function TermsPage() {
  return (
    <LegalDraft title="Terms of Service">
      <p>STORAVID is in early development. Several tools are not connected to a provider yet, and the order, store and billing figures shown are sample data.</p>
    </LegalDraft>
  );
}
