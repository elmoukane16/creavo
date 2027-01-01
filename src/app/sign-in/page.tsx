import { AuthForm } from "@/components/auth/auth-form";
import { AuthShell } from "@/components/auth/auth-shell";
import { homeScreen } from "@/lib/home-screen";

export const metadata = { title: "Sign in", appleWebApp: homeScreen };

export default function SignInPage() {
  return (
    <AuthShell title="Welcome to STORAVID" intro="Your all-in-one AI-powered commerce platform.">
      <AuthForm mode="sign-in" />
    </AuthShell>
  );
}
