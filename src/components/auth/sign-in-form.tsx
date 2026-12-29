"use client";

import * as React from "react";
import Link from "next/link";
import { Loader2, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Account } from "@/lib/account";

export function SignInForm() {
  const [configured, setConfigured] = React.useState<boolean | null>(null);
  const [error, setError] = React.useState("");
  const [busy, setBusy] = React.useState(false);

  React.useEffect(() => {
    fetch("/api/auth/me", { cache: "no-store" })
      .then((r) => r.json() as Promise<Account>)
      .then((a) => setConfigured(a.configured))
      .catch(() => {
        setConfigured(true);
        setError("Could not reach the sign-in service. Check your connection and try again.");
      });
  }, []);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    setBusy(true);
    setError("");
    const res = await fetch("/api/auth/sign-in", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: data.get("email"), password: data.get("password") }),
    }).catch(() => null);
    if (res?.ok) return window.location.assign("/");
    const body = (await res?.json().catch(() => null)) as { message?: string } | null | undefined;
    setError(body?.message ?? "Could not sign in. Please try again.");
    setBusy(false);
  }

  if (configured === null) {
    return <p role="status" className="flex items-center justify-center gap-2 py-6 text-sm text-muted"><Loader2 className="size-4 animate-spin" /> Loading…</p>;
  }

  if (!configured) {
    return (
      <div className="space-y-4">
        <p role="status" className="rounded-lg bg-accent-soft p-3 text-sm text-accent-ink">Accounts are not open yet. You can explore STORAVID without signing in.</p>
        <Button asChild variant="accent" size="lg" className="w-full"><Link href="/">Explore STORAVID</Link></Button>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <label className="block space-y-1.5 text-sm font-medium">Email<Input name="email" type="email" autoComplete="username" required /></label>
      <label className="block space-y-1.5 text-sm font-medium">Password<Input name="password" type="password" autoComplete="current-password" required /></label>
      {error && <p role="alert" className="rounded-lg bg-accent-soft p-3 text-sm text-accent-ink">{error}</p>}
      <Button type="submit" variant="accent" size="lg" className="w-full" disabled={busy}>
        {busy ? <Loader2 className="animate-spin" /> : <Mail />}
        {busy ? "Signing in…" : "Continue with Email"}
      </Button>
    </form>
  );
}
