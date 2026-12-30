"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell } from "lucide-react";
import { Dropdown } from "@/components/ui/dropdown";
import { listNewOrders, markOrdersSeen } from "@/lib/commerce/repository";
import type { NewOrder } from "@/lib/commerce/types";
import { setUnreadOrders } from "@/lib/commerce/unread";
import { formatCurrency } from "@/lib/utils";

/** Fired when unread orders go up, so an open order list can reload itself. */
export const NEW_ORDERS_EVENT = "storavid:new-orders";

/** Fired by a screen that removed orders, so the number is right at once. */
export const ORDERS_CHANGED_EVENT = "storavid:orders-changed";

const EVERY = 60_000;

/**
 * Checks once a minute, and only while the tab is visible: one small query, no paid realtime.
 * It works while STORAVID is open; nothing is sent by email, SMS or push.
 */
export function NotificationsMenu() {
  const pathname = usePathname();
  const [orders, setOrders] = React.useState<NewOrder[]>([]);
  const [count, setCount] = React.useState(0);
  const [failed, setFailed] = React.useState(false);
  const known = React.useRef<number | null>(null);

  const check = React.useCallback(async () => {
    try {
      const next = await listNewOrders();
      setOrders(next.orders);
      setCount(next.count);
      setUnreadOrders(next.count);
      setFailed(false);
      if (known.current !== null && next.count > known.current) window.dispatchEvent(new Event(NEW_ORDERS_EVENT));
      known.current = next.count;
    } catch {
      setFailed(true);
    }
  }, []);

  React.useEffect(() => { void check(); }, [check, pathname]);
  React.useEffect(() => {
    const tick = () => { if (document.visibilityState === "visible") void check(); };
    const timer = window.setInterval(tick, EVERY);
    document.addEventListener("visibilitychange", tick);
    window.addEventListener(ORDERS_CHANGED_EVENT, tick);
    return () => { window.clearInterval(timer); document.removeEventListener("visibilitychange", tick); window.removeEventListener(ORDERS_CHANGED_EVENT, tick); };
  }, [check]);

  const read = (id?: string) => void markOrdersSeen(id).then(check).catch(() => setFailed(true));

  return (
    <Dropdown
      label={count ? `Notifications, ${count} new ${count === 1 ? "order" : "orders"}` : "Notifications"}
      triggerClassName="relative grid size-10 place-items-center rounded-lg pointer-coarse:size-11 transition-colors hover:bg-cream"
      panelClassName="w-[min(22rem,calc(100vw-5rem))]"
      trigger={<>
        <Bell className="size-[18px]" />
        {count > 0 && <span className="absolute right-0.5 top-0.5 min-w-4 rounded-full bg-accent-ink px-1 text-[10px] font-semibold leading-4 text-white">{count > 99 ? "99+" : count}</span>}
      </>}
    >
      {(close) => (
        <>
          <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
            <p className="text-sm font-semibold">Notifications</p>
            {count > 0 && <button type="button" className="text-xs font-medium underline" onClick={() => read()}>Mark all as read</button>}
          </div>
          {failed && <p role="alert" className="px-4 py-3 text-sm text-accent-ink">Could not check for new orders.</p>}
          {orders.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-muted">No new orders.</p>
          ) : (
            <ul className="max-h-80 divide-y divide-line overflow-y-auto">
              {orders.map((o) => (
                <li key={o.id}>
                  <Link href={`/orders?order=${encodeURIComponent(o.reference)}`} onClick={() => { close(); read(o.id); }} className="block px-4 py-3 text-sm hover:bg-cream">
                    <span className="block font-medium">New order {o.reference}</span>
                    <span className="block text-muted">{[o.customerName, o.productName, formatCurrency(Number(o.total), o.currency)].filter(Boolean).join(" · ")}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </Dropdown>
  );
}
