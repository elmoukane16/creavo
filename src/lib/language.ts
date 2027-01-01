"use client";

import * as React from "react";

export type AppLanguage = "en" | "fr";
const KEY = "storavid-language";
const CHANGED = "storavid-language-changed";
let memory: AppLanguage = "en"; // used when the browser refuses to store anything

const read = (): AppLanguage => {
  try { return localStorage.getItem(KEY) === "fr" ? "fr" : "en"; } catch { return memory; }
};
const watch = (notify: () => void) => {
  window.addEventListener(CHANGED, notify);
  window.addEventListener("storage", notify);
  return () => { window.removeEventListener(CHANGED, notify); window.removeEventListener("storage", notify); };
};

export function setLanguage(language: AppLanguage) {
  memory = language;
  try { localStorage.setItem(KEY, language); } catch {}
  window.dispatchEvent(new Event(CHANGED));
}

/** The merchant's language for the screens that are translated. Kept on this device. */
export const useLanguage = () => React.useSyncExternalStore(watch, read, () => "en" as AppLanguage);
