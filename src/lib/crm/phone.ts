/** Turns a number typed the local way into an international one, for WhatsApp and calls. No framework imports. */
import { phoneKey, whatsappLink } from "./summary.ts";

/** Calling code, and whether the leading 0 is only used inside the country and must be dropped abroad. */
const CODES: Record<string, { iso: string; code: string; dropZero?: boolean }> = {
  "Côte d'Ivoire": { iso: "CI", code: "225" }, // since 2021 the 0 is part of the number
  "Senegal": { iso: "SN", code: "221" }, "Mali": { iso: "ML", code: "223" }, "Guinea": { iso: "GN", code: "224" }, "Chad": { iso: "TD", code: "235" }, "Cameroon": { iso: "CM", code: "237" },
  "Zambia": { iso: "ZM", code: "260", dropZero: true }, "Tanzania": { iso: "TZ", code: "255", dropZero: true }, "DR Congo": { iso: "CD", code: "243", dropZero: true },
  "Zimbabwe": { iso: "ZW", code: "263", dropZero: true }, "Nigeria": { iso: "NG", code: "234", dropZero: true }, "Morocco": { iso: "MA", code: "212", dropZero: true },
  "Algeria": { iso: "DZ", code: "213", dropZero: true }, "Tunisia": { iso: "TN", code: "216" }, "Egypt": { iso: "EG", code: "20", dropZero: true },
  "France": { iso: "FR", code: "33", dropZero: true }, "Spain": { iso: "ES", code: "34" }, "Germany": { iso: "DE", code: "49", dropZero: true },
  "United Kingdom": { iso: "GB", code: "44", dropZero: true }, "USA": { iso: "US", code: "1" }, "Canada": { iso: "CA", code: "1" },
  "Saudi Arabia": { iso: "SA", code: "966", dropZero: true }, "United Arab Emirates": { iso: "AE", code: "971", dropZero: true },
};

export const PHONE_COUNTRIES = Object.keys(CODES).sort((a, b) => a.localeCompare(b));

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
