import { browserClient } from "@/lib/supabase/client";

export function pushSupport(): "ok" | "install-first" | "unsupported" {
  if (typeof window === "undefined") return "unsupported";
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent);
  // Apple only allows notifications once the site has been added to the Home Screen.
  if (ios && !window.matchMedia("(display-mode: standalone)").matches) return "install-first";
  return "serviceWorker" in navigator && "PushManager" in window && "Notification" in window ? "ok" : "unsupported";
}

export async function currentSubscription() {
  if (pushSupport() !== "ok") return null;
  const registration = await navigator.serviceWorker.getRegistration("/");
  return (await registration?.pushManager.getSubscription()) ?? null;
}

const bytes = (base64url: string) =>
  Uint8Array.from(atob(base64url.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

const deviceLabel = () => {
  const ua = navigator.userAgent;
  const browser = /Edg\//.test(ua) ? "Edge" : /Firefox\//.test(ua) ? "Firefox" : /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "Browser";
  const system = /Android/.test(ua) ? "Android" : /iPhone|iPad/.test(ua) ? "iPhone or iPad" : /Windows/.test(ua) ? "Windows" : /Mac/.test(ua) ? "Mac" : "device";
  return `${browser} on ${system}`;
};

/** Call only from a button press: this is what asks the browser for permission. */
export async function enablePush() {
  if ((await Notification.requestPermission()) !== "granted") throw new Error("Notifications are blocked. Allow them for this site in your browser settings.");
  const res = await fetch("/api/push/key");
  if (!res.ok) throw new Error("Notifications are not available right now.");
  const { publicKey } = (await res.json()) as { publicKey: string };
  await navigator.serviceWorker.register("/sw.js");
  const registration = await navigator.serviceWorker.ready;
  const subscription = (await registration.pushManager.getSubscription())
    ?? (await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(publicKey) }));
  const { keys } = subscription.toJSON();
  const { error } = await browserClient().rpc("save_push_subscription", {
    p_endpoint: subscription.endpoint, p_p256dh: keys?.p256dh, p_auth: keys?.auth, p_label: deviceLabel(),
  });
  if (error) {
    await subscription.unsubscribe();
    throw new Error(error.message === "too_many_devices" ? "You have 10 devices already. Remove one first." : "Could not save this device.");
  }
}

/** Stops notifications on this browser: used by the Settings button and before signing out. */
export async function disablePush() {
  const subscription = await currentSubscription();
  if (!subscription) return;
  await browserClient().from("push_subscriptions").delete().eq("endpoint", subscription.endpoint);
  await subscription.unsubscribe();
}
