/** Turns a number typed the local way into an international one, for WhatsApp and calls. No framework imports. */
import { phoneKey, whatsappLink } from "./summary.ts";

/** Calling code, and whether the leading 0 is only used inside the country and must be dropped abroad. */
const CODES: Record<string, { code: string; dropZero?: boolean }> = {
  "Côte d'Ivoire": { code: "225" }, // since 2021 the 0 is part of the number
  "Senegal": { code: "221" }, "Mali": { code: "223" }, "Guinea": { code: "224" }, "Chad": { code: "235" }, "Cameroon": { code: "237" },
  "Zambia": { code: "260", dropZero: true }, "Tanzania": { code: "255", dropZero: true }, "DR Congo": { code: "243", dropZero: true },
  "Zimbabwe": { code: "263", dropZero: true }, "Nigeria": { code: "234", dropZero: true }, "Morocco": { code: "212", dropZero: true },
  "Algeria": { code: "213", dropZero: true }, "Tunisia": { code: "216" }, "Egypt": { code: "20", dropZero: true },
  "France": { code: "33", dropZero: true }, "Spain": { code: "34" }, "Germany": { code: "49", dropZero: true },
  "United Kingdom": { code: "44", dropZero: true }, "USA": { code: "1" }, "Canada": { code: "1" },
  "Saudi Arabia": { code: "966", dropZero: true }, "United Arab Emirates": { code: "971", dropZero: true },
};

export const PHONE_COUNTRIES = Object.keys(CODES).sort((a, b) => a.localeCompare(b));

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
