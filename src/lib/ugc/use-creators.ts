"use client";

import * as React from "react";
import { demoCreators } from "./creators";
import type { AiCreator } from "./types";

export interface CreatorCatalog { source: "demo" | "provider"; creators: AiCreator[] }

/** Loads the creator catalog from the server. Starts with the demo set so the UI never flashes empty. */
export function useCreators(): CreatorCatalog {
  const [catalog, setCatalog] = React.useState<CreatorCatalog>({ source: "demo", creators: demoCreators });
  React.useEffect(() => {
    let live = true;
    fetch("/api/ugc/creators", { cache: "no-store" })
      .then((r) => (r.ok ? (r.json() as Promise<CreatorCatalog>) : null))
      .then((d) => { if (live && d?.creators?.length) setCatalog(d); })
      .catch(() => undefined);
    return () => { live = false; };
  }, []);
  return catalog;
}