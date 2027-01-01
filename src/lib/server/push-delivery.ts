/** The parts of web push that need no network or database, so they can be tested. */
export interface Subscription { id: string; endpoint: string; p256dh: string; auth: string }

/** What appears on a lock screen: the order number and amount, never who ordered or where they live. */
export function orderMessage(order: { reference: string; total: number | string; currency: string }) {
  return {
    title: "New order / Nouvelle commande",
    body: `${order.reference} · ${Number(order.total).toLocaleString("fr-FR")} ${order.currency}`,
    url: `/orders?order=${encodeURIComponent(order.reference)}`,
    tag: order.reference,
  };
}

/** Sends to every device, and forgets those the push service says no longer exist. */
export async function deliver(
  subscriptions: Subscription[],
  send: (s: Subscription) => Promise<unknown>,
  forget: (id: string) => Promise<unknown>,
) {
  const results = await Promise.all(subscriptions.map(async (s) => {
    try {
      await send(s);
      return "sent" as const;
    } catch (e) {
      const status = (e as { statusCode?: number }).statusCode;
      if (status !== 404 && status !== 410) return "failed" as const;
      await forget(s.id);
      return "removed" as const;
    }
  }));
  const count = (r: string) => results.filter((x) => x === r).length;
  return { sent: count("sent"), removed: count("removed"), failed: count("failed") };
}
