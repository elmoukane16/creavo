import { AuthForm } from "@/components/auth/auth-form";
import { AuthShell } from "@/components/auth/auth-shell";

export const metadata = { title: "Reset password" };

export default function ForgotPasswordPage() {
  return (
    <AuthShell title="Reset your password" intro="We will email you a link to choose a new one.">
      <AuthForm mode="forgot-password" />
    </AuthShell>
  );
}
