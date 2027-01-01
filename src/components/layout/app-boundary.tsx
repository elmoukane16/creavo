"use client";

import * as React from "react";

declare global {
  interface Window { storavid?: { show: (why: "slow" | "off" | "bad") => void; missing: () => void; lost: (e: unknown) => boolean; ready: boolean } }
}

/** Shows the way out of lib/recovery for a fault in the app's own code. A file missing after an update loads the new version, once. */
export function wayOut(error: unknown) {
  if (window.storavid?.lost(error)) window.storavid.missing();
  else window.storavid?.show("bad");
}

/** Tells the watch in the page that the app's code is running. */
export function AppReady() {
  React.useEffect(() => { if (window.storavid) window.storavid.ready = true; }, []);
  return null;
}

/** Around the whole merchant app: a fault in the frame itself must not leave an empty page. */
export class AppBoundary extends React.Component<{ children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError = () => ({ failed: true });
  componentDidCatch(error: unknown) { wayOut(error); }
  render() { return this.state.failed ? <main data-failed className="min-h-dvh bg-paper" /> : this.props.children; }
}
