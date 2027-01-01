import { AuthForm } from "@/components/auth/auth-form";
import { AuthShell } from "@/components/auth/auth-shell";

export const metadata = { title: "Create account" };

export default function SignUpPage() {
  return (
    <AuthShell title="Create your account" intro="Your products, orders and customers in one place.">
      <AuthForm mode="sign-up" />
    </AuthShell>
  );
}
