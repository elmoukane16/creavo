import { AuthForm } from "@/components/auth/auth-form";
import { AuthShell } from "@/components/auth/auth-shell";

export const metadata = { title: "Sign in" };

export default function SignInPage() {
  return (
    <AuthShell title="Welcome to STORAVID" intro="Your all-in-one AI-powered commerce platform.">
      <AuthForm mode="sign-in" />
    </AuthShell>
  );
}
