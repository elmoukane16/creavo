import { T } from "@/lib/i18n/use-t";
import { LegalDraft } from "@/components/auth/legal-draft";

export const metadata = { title: "Terms of Service" };

export default function TermsPage() {
  return (
    <LegalDraft title="Terms of Service">
      <p><T>{"STORAVID is in early development. Several tools are not connected to a provider yet. Orders and stores are records you enter yourself, and payments are not set up."}</T></p>
    </LegalDraft>
  );
}
