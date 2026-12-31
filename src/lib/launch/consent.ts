/** Raise this when the wording below changes, so older agreements stop counting. */
export const CONSENT_VERSION = "2026-12-31";

export const GOOGLE_TERMS_URL = "https://aistudio.google.com/docs/terms";

/** What the merchant agrees to before anything is sent to Google. Based on the terms for the unpaid Gemini service. */
export const CONSENT_POINTS = [
  "Up to 3 of your product photos, the market and language, and anything you type in the notes are sent to Google's free Gemini service.",
  "Google uses what is sent, and the answers, to improve its products and AI models. People at Google may read it.",
  "Do not send photos or notes showing people, addresses, phone numbers, or anything private or confidential.",
  "Google does not allow this free service for people in the European Economic Area, Switzerland or the United Kingdom, or for anyone under 18.",
] as const;

export const CONSENT_LABEL = "I agree to send this product to Google, I am 18 or older, and I am not in the European Economic Area, Switzerland or the United Kingdom.";
