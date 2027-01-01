"use client";

import * as React from "react";

let quiet = false;
const waiting = new Set<() => void>();
const subscribe = (l: () => void) => {
  waiting.add(l);
  if (!quiet && waiting.size === 1) {
    const go = () => window.setTimeout(() => { quiet = true; waiting.forEach((w) => w()); }, 4000);
    if (document.readyState === "complete") go(); else window.addEventListener("load", go, { once: true });
  }
  return () => { waiting.delete(l); };
};

/**
 * For the menu links that are always on screen: the other pages are fetched ahead only once the page being opened has had
 * time to finish, so on a phone network they do not compete with it. Give the result to a Link's `prefetch`.
 */
export const usePrefetch = () => (React.useSyncExternalStore(subscribe, () => quiet, () => false) ? undefined : false);
