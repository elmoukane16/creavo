/** The merchant's language, readable outside React too: amounts and dates are formatted by plain functions. */
export type AppLanguage = "en" | "fr";
const KEY = "storavid-language";
const CHANGED = "storavid-language-changed";
let memory: AppLanguage = "en"; // used when the browser refuses to store anything

/** English on the server, where the browser's choice is not known. */
export const currentLanguage = (): AppLanguage => {
  if (typeof window === "undefined") return "en";
  try { return localStorage.getItem(KEY) === "fr" ? "fr" : "en"; } catch { return memory; }
};
export const currentLocale = () => (currentLanguage() === "fr" ? "fr-FR" as const : "en-US" as const);

export const watchLanguage = (notify: () => void) => {
  window.addEventListener(CHANGED, notify);
  window.addEventListener("storage", notify);
  return () => { window.removeEventListener(CHANGED, notify); window.removeEventListener("storage", notify); };
};
export function setLanguage(language: AppLanguage) {
  memory = language;
  try { localStorage.setItem(KEY, language); } catch {}
  window.dispatchEvent(new Event(CHANGED));
}
