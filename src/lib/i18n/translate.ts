import type { AppLanguage } from "../language-store.ts";
import { fr } from "./fr.ts";

export type Values = Record<string, string | number | null | undefined>;
const fill = (text: string, values: Values) => text.replace(/\{(\w+)\}/g, (all, name: string) => (name in values ? String(values[name] ?? "") : all));

/** Texts made in the code, such as "{name}: the file is empty.", found again by their fixed words. The longest match first. */
const patterns = Object.keys(fr).filter((k) => k.includes("{")).map((key) => {
  const names: string[] = [];
  const source = key.split(/(\{\w+\})/).map((part) => {
    const name = /^\{(\w+)\}$/.exec(part)?.[1];
    if (!name) return part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    names.push(name);
    return "([\\s\\S]+?)";
  }).join("");
  return { key, names, test: new RegExp(`^${source}$`), fixed: key.replace(/\{\w+\}/g, "").length };
}).filter((p) => p.fixed >= 6).sort((a, b) => b.fixed - a.fixed);

/**
 * The English text is the key, so a screen reads normally in the code and a missing translation shows English, never a
 * code. Values come from the merchant's data and are put in as they are. A "message" or "country" is a word of our own.
 */
export function translate(language: AppLanguage, text: string, values?: Values): string {
  if (language === "en") return values ? fill(text, values) : text;
  const exact = Object.hasOwn(fr, text) ? fr[text] : undefined;
  if (exact !== undefined) return values ? fill(exact, values) : exact;
  if (values) return fill(text, values);
  for (const { key, names, test } of patterns) {
    const found = test.exec(text);
    if (found) return fill(fr[key], Object.fromEntries(names.map((n, i) => [n, /^(message|country|targetCountry)$/.test(n) ? translate(language, found[i + 1]) : found[i + 1]])));
  }
  return text;
}
