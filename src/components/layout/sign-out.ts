import { disablePush } from "@/lib/push/client";

/** The one way to sign out, from the account menu and from the sidebar. */
export async function signOut() {
  // A signed-out device must stop receiving this account's orders.
  await disablePush().catch(() => {});
  await fetch("/api/auth/sign-out", { method: "POST" });
  window.location.assign("/sign-in");
}
