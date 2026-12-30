/** Server only: uses the service key and the private signing key. Never import from a client component. */
import * as webpush from "web-push";
import { deliver, type Subscription } from "./push-delivery.ts";
import type { SupabaseConfig } from "./supabase.ts";

interface PushConfig { vapid_public: string | null; vapid_private: string | null; hook_secret: string; site_url: string }

async function rest<T>(config: SupabaseConfig, path: string, method = "GET", body?: unknown): Promise<T> {
  const res = await fetch(`${config.url}/rest/v1/${path}`, {
    method,
    headers: { apikey: config.serviceKey, Authorization: `Bearer ${config.serviceKey}`, "Content-Type": "application/json", Prefer: "return=representation" },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Database request failed (${res.status})`);
  const text = await res.text();
  return (text ? JSON.parse(text) : null) as T;
}

/** The signing keys are made on first use and kept in a table only the server can read. */
export async function pushConfig(config: SupabaseConfig) {
  const read = async () => (await rest<PushConfig[]>(config, "push_config?select=vapid_public,vapid_private,hook_secret,site_url"))[0];
  let row = await read();
  if (!row.vapid_public) {
    const keys = webpush.generateVAPIDKeys();
    // The filter makes the first writer win, so two requests cannot end up with different keys.
    await rest(config, "push_config?id=eq.true&vapid_public=is.null", "PATCH", { vapid_public: keys.publicKey, vapid_private: keys.privateKey });
    row = await read();
  }
  return { publicKey: row.vapid_public!, privateKey: row.vapid_private!, hookSecret: row.hook_secret, siteUrl: row.site_url };
}

export async function sendToOwner(config: SupabaseConfig, ownerId: string, message: object) {
  const keys = await pushConfig(config);
  const subscriptions = await rest<Subscription[]>(config, `push_subscriptions?select=id,endpoint,p256dh,auth&owner_id=eq.${encodeURIComponent(ownerId)}`);
  return deliver(
    subscriptions,
    (s) => webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(message), {
      vapidDetails: { subject: keys.siteUrl, publicKey: keys.publicKey, privateKey: keys.privateKey },
      TTL: 60 * 60 * 24, urgency: "high", timeout: 6000,
    }),
    (id) => rest(config, `push_subscriptions?id=eq.${id}`, "DELETE"),
  );
}

/** Marks a fresh, unread order as notified and returns it; a second call gets nothing. */
export async function claimOrder(config: SupabaseConfig, orderId: string) {
  const since = new Date(Date.now() - 10 * 60_000).toISOString();
  const rows = await rest<{ owner_id: string; reference: string; total: string; currency: string }[]>(
    config,
    `orders?id=eq.${orderId}&source=eq.checkout&pushed_at=is.null&seen_at=is.null&created_at=gte.${since}&select=owner_id,reference,total,currency`,
    "PATCH",
    { pushed_at: new Date().toISOString() },
  );
  return rows[0] ?? null;
}
