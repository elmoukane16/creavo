/** Turns a number typed the local way into an international one, for WhatsApp and calls. No framework imports. */
import { phoneKey, whatsappLink } from "./summary.ts";

/** Calling code, and whether the leading 0 is only used inside the country and must be dropped abroad. */
const CODES: Record<string, { iso: string; code: string; dropZero?: boolean }> = {
  "Côte d'Ivoire": { iso: "CI", code: "225" }, // since 2021 the 0 is part of the number
  "Senegal": { iso: "SN", code: "221" }, "Mali": { iso: "ML", code: "223" }, "Guinea": { iso: "GN", code: "224" }, "Chad": { iso: "TD", code: "235" }, "Cameroon": { iso: "CM", code: "237" },
  "Gabon": { iso: "GA", code: "241", dropZero: true }, "Congo": { iso: "CG", code: "242" }, "Burkina Faso": { iso: "BF", code: "226" }, "Benin": { iso: "BJ", code: "229" }, "Togo": { iso: "TG", code: "228" }, "Niger": { iso: "NE", code: "227" },
  "Zambia": { iso: "ZM", code: "260", dropZero: true }, "Tanzania": { iso: "TZ", code: "255", dropZero: true }, "DR Congo": { iso: "CD", code: "243", dropZero: true },
  "Zimbabwe": { iso: "ZW", code: "263", dropZero: true }, "Nigeria": { iso: "NG", code: "234", dropZero: true }, "Morocco": { iso: "MA", code: "212", dropZero: true },
  "Algeria": { iso: "DZ", code: "213", dropZero: true }, "Tunisia": { iso: "TN", code: "216" }, "Egypt": { iso: "EG", code: "20", dropZero: true },
  "France": { iso: "FR", code: "33", dropZero: true }, "Spain": { iso: "ES", code: "34" }, "Germany": { iso: "DE", code: "49", dropZero: true },
  "United Kingdom": { iso: "GB", code: "44", dropZero: true }, "USA": { iso: "US", code: "1" }, "Canada": { iso: "CA", code: "1" },
  "Saudi Arabia": { iso: "SA", code: "966", dropZero: true }, "United Arab Emirates": { iso: "AE", code: "971", dropZero: true },
};

export const PHONE_COUNTRIES = Object.keys(CODES).sort((a, b) => a.localeCompare(b));

/** How many digits a complete number has inside each country, without the leading 0 that is dropped abroad. */
const LENGTHS: Record<string, number[]> = {
  CI: [10], SN: [9], ML: [8], GN: [9], TD: [8], CM: [9], GA: [8], CG: [9], BF: [8], BJ: [10], TG: [8], NE: [8], ZM: [9], TZ: [9], CD: [9], ZW: [9], NG: [10], MA: [9], DZ: [9], TN: [8], EG: [10],
  FR: [9], ES: [9], DE: [10, 11], GB: [10], US: [10], CA: [10], SA: [9], AE: [9],
};
/** "+225". Empty for a country STORAVID does not know. */
export const callingCode = (country: string) => (Object.hasOwn(CODES, country) ? `+${CODES[country].code}` : "");
/** Two letters, as in SN or CI. Empty for a country STORAVID does not know. */
export const countryCode = (country: string) => (Object.hasOwn(CODES, country) ? CODES[country].iso : "");

/** A complete number split into its calling code and the rest, or null when digits are missing, too many, or the country is unknown. */
export function splitPhone(phone: string, country: string): { code: string; rest: string; dropZero: boolean } | null {
  const typed = phone.trim(), digits = phoneKey(typed).replace(/^00/, ""), abroad = /^(\+|00)/.test(typed);
  const fits = (c: (typeof CODES)[string], rest: string) => LENGTHS[c.iso].includes(rest.length);
  const from = (c: (typeof CODES)[string] | undefined, withCode: boolean) => {
    if (!c || (withCode && !digits.startsWith(c.code))) return null;
    let rest = withCode ? digits.slice(c.code.length) : digits;
    if (c.dropZero) rest = rest.replace(/^0/, "");
    return fits(c, rest) ? { code: c.code, rest, dropZero: Boolean(c.dropZero) } : null;
  };
  const own = Object.hasOwn(CODES, country) ? CODES[country] : undefined;
  if (abroad) return from(own, true) ?? Object.values(CODES).map((c) => from(c, true)).find(Boolean) ?? null;
  return from(own, false) ?? from(own, true);
}

/** The countries with their names in the merchant's language, in that language's order. */
export function phoneCountries(locale: "en-US" | "fr-FR") {
  const names = new Intl.DisplayNames(locale, { type: "region" });
  return PHONE_COUNTRIES.map((id) => ({ id, name: names.of(CODES[id].iso) ?? id })).sort((a, b) => a.name.localeCompare(b.name, locale));
}

/** True when the number already says which country it belongs to. */
export const isInternational = (phone: string) => whatsappLink(phone) !== null;

/** "77 123 45 67" in Senegal becomes "+221771234567". Null when the country is unknown or too few digits remain. */
export function toInternational(phone: string, country: string): string | null {
  if (isInternational(phone)) return `+${phoneKey(phone).replace(/^00/, "")}`;
  const rule = Object.hasOwn(CODES, country) ? CODES[country] : undefined;
  if (!rule) return null;
  let digits = phoneKey(phone);
  // Typed with the country code but without the +.
  if (digits.startsWith(rule.code) && digits.length >= rule.code.length + 8) return `+${digits}`;
  if (rule.dropZero) digits = digits.replace(/^0/, "");
  const full = `+${rule.code}${digits}`;
  return digits.length >= 7 && full.length <= 16 ? full : null;
}

export const telLink = (phone: string) => `tel:${phone.replace(/[^+\d]/g, "")}`;
