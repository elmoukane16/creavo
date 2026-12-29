"use client";

import * as React from "react";
import Link from "next/link";
import { Bell } from "lucide-react";
import { Dropdown } from "@/components/ui/dropdown";
import { DemoBadge } from "@/components/shared/demo-badge";
import { notifications as seed } from "@/lib/data/notifications";
import { cn } from "@/lib/utils";

export function NotificationsMenu() {
  const [items, setItems] = React.useState(seed);
  const unread = items.filter((n) => !n.read).length;

  return (
    <Dropdown
      label={unread ? `Notifications, ${unread} unread` : "Notifications"}
      triggerClassName="relative grid size-10 place-items-center rounded-lg transition-colors hover:bg-cream"
      panelClassName="w-[min(22rem,calc(100vw-5rem))]"
      trigger={<>
        <Bell className="size-[18px]" />
        {unread > 0 && <span className="absolute right-2.5 top-2.5 size-2 rounded-full bg-accent ring-2 ring-white" />}
      </>}
    >
      {(close) => (
        <>
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <p className="flex items-center gap-2 text-sm font-semibold">Notifications <DemoBadge /></p>
            <button className="text-xs text-muted hover:text-ink disabled:opacity-40" disabled={unread === 0} onClick={() => setItems((l) => l.map((n) => ({ ...n, read: true })))}>
              Mark all as read
            </button>
          </div>
          <ul className="max-h-80 divide-y divide-line overflow-y-auto">
            {items.map((n) => (
              <li key={n.id}>
                <Link
                  href={n.href} role="menuitem"
                  onClick={() => { setItems((l) => l.map((x) => (x.id === n.id ? { ...x, read: true } : x))); close(); }}
                  className="flex gap-3 px-4 py-3 transition-colors hover:bg-cream/60"
                >
                  <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", n.read ? "bg-transparent" : "bg-accent")} />
                  <span className="min-w-0">
                    <span className="block text-sm font-medium">{n.title}</span>
                    <span className="block text-xs text-muted">{n.body}</span>
                    <span className="mt-1 block text-[11px] text-muted">{n.when}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </Dropdown>
  );
}