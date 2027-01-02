"use client";

import * as React from "react";
import { noteSource, readSource } from "@/lib/storefront/source";
import { browserClient } from "@/lib/supabase/client";

/** Counts one visit to a landing page per browser session, with the ad it came from and nothing about the person. */
export function Visit({ page, place }: { page: string; place: string }) {
  React.useEffect(() => {
    const key = `storavid-visit:${page}`;
    try { if (sessionStorage.getItem(key)) return; sessionStorage.setItem(key, "1"); } catch { /* counted again next time */ }
    noteSource(place);
    // Nothing is sent until someone waits for the answer.
    browserClient().rpc("note_page_visit", { p_page: page, p_ad: readSource(place)?.ad ?? "" }).then(() => undefined, () => undefined);
  }, [page, place]);
  return null;
}
