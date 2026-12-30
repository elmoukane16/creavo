import { AuthForm } from "@/components/auth/auth-form";
import { AuthShell } from "@/components/auth/auth-shell";

export const metadata = { title: "Create account" };

export default function SignUpPage() {
  return (
    <AuthShell title="Create your account" intro="Your all-in-one AI-powered commerce platform.">
      <AuthForm mode="sign-up" />
    </AuthShell>
  );
}
