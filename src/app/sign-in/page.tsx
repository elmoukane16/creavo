import { AuthForm } from "@/components/auth/auth-form";
import { AuthShell } from "@/components/auth/auth-shell";
import { AppBoundary, AppReady } from "@/components/layout/app-boundary";
import { homeScreen } from "@/lib/home-screen";
import { WATCH } from "@/lib/recovery";

export const metadata = { title: "Sign in", appleWebApp: homeScreen };

export default function SignInPage() {
  return (
    <AppBoundary><script dangerouslySetInnerHTML={{ __html: WATCH }} /><AuthShell title="Welcome to STORAVID" intro="Your all-in-one AI-powered commerce platform.">
      <AuthForm mode="sign-in" />
    </AuthShell><AppReady /></AppBoundary>
  );
}
