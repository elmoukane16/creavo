"use client";

import * as React from "react";

let unread = 0;
const listeners = new Set<() => void>();

/** Set by the notifications menu, which already checks once a minute, so nothing else has to ask the database. */
export function setUnreadOrders(count: number) {
  if (count === unread) return;
  unread = count;
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

export const useUnreadOrders = () => React.useSyncExternalStore(subscribe, () => unread, () => 0);
