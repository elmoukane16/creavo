"use client";

import { Bell } from "lucide-react";
import { Dropdown } from "@/components/ui/dropdown";

/** Nothing sends notifications yet, so there are none to show. */
export function NotificationsMenu() {
  return (
    <Dropdown
      label="Notifications"
      triggerClassName="relative grid size-10 place-items-center rounded-lg transition-colors hover:bg-cream"
      panelClassName="w-[min(22rem,calc(100vw-5rem))]"
      trigger={<Bell className="size-[18px]" />}
    >
      {() => (
        <>
          <p className="border-b border-line px-4 py-3 text-sm font-semibold">Notifications</p>
          <p className="px-4 py-8 text-center text-sm text-muted">No notifications yet.</p>
        </>
      )}
    </Dropdown>
  );
}
