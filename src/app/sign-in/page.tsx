import Link from "next/link";
import { SignInForm } from "@/components/auth/sign-in-form";
import { Logo } from "@/components/layout/logo";

export const metadata = { title: "Sign in" };

export default function SignInPage() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-cream px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="rounded-2xl border border-line bg-white p-6 sm:p-8">
          <Logo />
          <p className="mt-8 text-xs font-medium uppercase tracking-[0.16em] text-accent-ink">Create. Market. Sell.</p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight">Welcome to STORAVID</h1>
          <p className="mb-6 mt-2 text-sm text-muted">Your all-in-one AI-powered commerce platform.</p>
          <SignInForm />
        </div>
        <p className="mt-5 text-center text-xs text-muted">
          <Link href="/privacy" className="underline-offset-4 hover:underline">Privacy Policy</Link>
          <span aria-hidden> · </span>
          <Link href="/terms" className="underline-offset-4 hover:underline">Terms of Service</Link>
        </p>
      </div>
    </main>
  );
}
