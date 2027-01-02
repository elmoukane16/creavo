"use client";

import * as React from "react";

/** Products a buyer keeps for later. Only their ids, only in this browser. */
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const EVENT = "storavid-saved";
const read = (key: string): string[] => { try { const v = JSON.parse(localStorage.getItem(key) ?? "[]"); return Array.isArray(v) ? v.filter((x) => typeof x === "string" && UUID.test(x)).slice(0, 60) : []; } catch { return []; } };

export function useSaved(shop: string) {
  const key = `storavid-saved:${shop}`;
  const [ids, setIds] = React.useState<string[] | null>(null);
  React.useEffect(() => {
    const load = () => setIds(read(key));
    load();
    window.addEventListener(EVENT, load);
    window.addEventListener("storage", load);
    return () => { window.removeEventListener(EVENT, load); window.removeEventListener("storage", load); };
  }, [key]);
  const toggle = (id: string) => {
    const now = read(key);
    const next = now.includes(id) ? now.filter((x) => x !== id) : [id, ...now].slice(0, 60);
    try { localStorage.setItem(key, JSON.stringify(next)); } catch { /* kept until the page closes */ }
    setIds(next);
    window.dispatchEvent(new Event(EVENT));
  };
  return { ids, toggle };
}
