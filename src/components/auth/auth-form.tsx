"use client";

import { useT } from "@/lib/i18n/use-t";
import { safePath } from "@/lib/safe-path";
import * as React from "react";
import { useHydrated } from "@/lib/use-hydrated";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { browserClient } from "@/lib/supabase/client";
import { googleEnabled, supabaseEnabled } from "@/lib/supabase/env";

export type AuthMode = "sign-in" | "sign-up" | "forgot-password" | "reset-password";

const submitLabel: Record<AuthMode, string> = {
  "sign-in": "Continue with Email",
  "sign-up": "Create account",
  "forgot-password": "Send reset link",
  "reset-password": "Save new password",
};
const link = "font-medium text-ink underline decoration-accent underline-offset-4 transition-colors hover:text-accent-ink";

/** Where to go after signing in. */
function wantedPath() {
  return safePath(new URLSearchParams(window.location.search).get("next"));
}

export function AuthForm({ mode }: { mode: AuthMode }) {
  const tr = useT();
  const hydrated = useHydrated();
  const [error, setError] = React.useState("");
  const [sent, setSent] = React.useState("");
  const [busy, setBusy] = React.useState(false);

  React.useEffect(() => {
    if (new URLSearchParams(window.location.search).get("error") === "link") setError("That link has expired or was already used.");
  }, []);

  if (!supabaseEnabled) {
    return (
      <div className="space-y-4">
        <p role="status" className="rounded-field bg-accent-soft p-3.5 text-sm text-accent-ink">{tr("Accounts are not open yet. You can explore STORAVID without signing in.")}</p>
        <Button asChild variant="accent" size="lg" className="w-full"><Link href="/">{tr("Explore STORAVID")}</Link></Button>
      </div>
    );
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    setBusy(true);
    setError("");
    const res = await fetch(`/api/auth/${mode}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) }).catch(() => null);
    const body = (await res?.json().catch(() => null)) as { message?: string; confirmEmail?: boolean } | null | undefined;
    if (res?.ok) {
      if (mode === "forgot-password") setSent("If that email has an account, a reset link is on its way.");
      else if (body?.confirmEmail) setSent("Check your inbox and open the link to confirm your email.");
      else return window.location.assign(wantedPath());
    } else setError(body?.message ?? "Something went wrong. Check your connection and try again.");
    setBusy(false);
  }

  async function google() {
    setError("");
    const { error: e } = await browserClient().auth.signInWithOAuth({ provider: "google", options: { redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(wantedPath())}` } });
    if (e) setError("Google sign-in is not available right now.");
  }

  if (sent) return <p role="status" className="rounded-field bg-accent-soft p-3.5 text-sm text-accent-ink">{sent} <Link href="/sign-in" className={link}>{tr("Back to sign in")}</Link></p>;

  const needsPassword = mode !== "forgot-password";
  return (
    <div className="space-y-4">
      {googleEnabled && (mode === "sign-in" || mode === "sign-up") && (
        <Button type="button" variant="outline" size="lg" className="w-full" onClick={google}>{tr("Continue with Google")}</Button>
      )}
      <form method="post" onSubmit={onSubmit} className="space-y-4">
        {mode === "sign-up" && <label className="block text-sm font-medium">{tr("Name")}<Input className="mt-2 h-12" name="name" autoComplete="name" maxLength={100} /></label>}
        {mode !== "reset-password" && <label className="block text-sm font-medium">{tr("Email")}<Input className="mt-2 h-12" name="email" type="email" autoComplete="username" required /></label>}
        {needsPassword && (
          <label className="block text-sm font-medium">
            {mode === "reset-password" ? tr("New password") : tr("Password")}
            <Input className="mt-2 h-12" name="password" type="password" required minLength={mode === "sign-in" ? undefined : 8} autoComplete={mode === "sign-in" ? "current-password" : "new-password"} />
          </label>
        )}
        {error && <p role="alert" className="rounded-field bg-danger-soft p-3.5 text-sm text-danger">{tr(error)}</p>}
        <Button type="submit" variant="accent" size="lg" className="w-full" disabled={busy || !hydrated}>
          {busy && <Loader2 className="animate-spin" />}
          {submitLabel[mode]}
        </Button>
      </form>
      <p className="text-center text-sm text-muted">
        {mode === "sign-in" ? (
          <><Link href="/forgot-password" className={link}>{tr("Forgot password?")}</Link> <span aria-hidden>·</span> <Link href="/sign-up" className={link}>{tr("Create account")}</Link></>
        ) : mode === "reset-password" ? null : (
          <Link href="/sign-in" className={link}>{tr("Back to sign in")}</Link>
        )}
      </p>
    </div>
  );
}
