import { AuthForm } from "@/components/auth/auth-form";
import { AuthShell } from "@/components/auth/auth-shell";

export const metadata = { title: "New password" };

export default function ResetPasswordPage() {
  return (
    <AuthShell title="Choose a new password" intro="Use at least 8 characters.">
      <AuthForm mode="reset-password" />
    </AuthShell>
  );
}
