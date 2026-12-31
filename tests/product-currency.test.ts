import { test } from "node:test";
import assert from "node:assert/strict";
import { countryNames, CURRENCIES, currencyLabel, currencyNote, currencyOf, formatAmount, withCountry } from "../src/lib/currency.ts";
import { formatPrice } from "../src/lib/storefront/price.ts";
import { emptyDraft, stepOfField, validateStep } from "../src/lib/products/validation.ts";

test("each country starts in its official currency", () => {
  const official: Record<string, string> = {
    "Côte d'Ivoire": "XOF", "Senegal": "XOF", "Chad": "XAF", "Zambia": "ZMW", "Tanzania": "TZS", "DR Congo": "CDF", "Zimbabwe": "ZWG",
    "Mali": "XOF", "Guinea": "GNF", "Cameroon": "XAF", "Morocco": "MAD", "Algeria": "DZD", "Tunisia": "TND",
    "Egypt": "EGP", "Nigeria": "NGN", "France": "EUR", "Spain": "EUR", "Germany": "EUR", "United Kingdom": "GBP", "USA": "USD",
    "Canada": "CAD", "Saudi Arabia": "SAR", "United Arab Emirates": "AED",
  };
  for (const country of countryNames.filter((c) => c !== "Other")) assert.equal(currencyOf(country), official[country], country);
});

test("every currency a country suggests can be selected", () => {
  for (const country of countryNames) if (currencyOf(country)) assert.ok(Object.hasOwn(CURRENCIES, currencyOf(country)), country);
});

test("without a single known currency the merchant must choose, and USD is never assumed", () => {
  for (const country of ["", "Other", "Atlantis", "constructor"]) assert.equal(currencyOf(country), "");
  assert.deepEqual(countryNames.filter((c) => currencyOf(c) === "USD"), ["USA"]);
  assert.equal(emptyDraft.currency, "");
  assert.ok(validateStep(1, { ...emptyDraft, targetCountry: "Other" }).currency);
  assert.ok(validateStep(1, emptyDraft).targetCountry);
  assert.equal(stepOfField("targetCountry"), 1);
});

test("the currency follows the country until it is picked by hand", () => {
  const ivory = withCountry(emptyDraft, "Côte d'Ivoire", false);
  assert.equal(ivory.currency, "XOF");
  assert.equal(withCountry(ivory, "Chad", false).currency, "XAF");
  assert.equal(withCountry(ivory, "Other", false).currency, "");
  assert.equal(withCountry({ ...ivory, currency: "EUR" }, "Chad", true).currency, "EUR");
});

test("a saved product keeps its currency and price, and the mismatch is pointed out", () => {
  const saved = { ...emptyDraft, targetCountry: "Côte d'Ivoire", currency: "XAF", price: "20000" };
  assert.deepEqual(withCountry(saved, "Senegal", true), { ...saved, targetCountry: "Senegal" });
  assert.match(currencyNote({ country: "Côte d'Ivoire", currency: "XAF", saved }), /uses XOF, but this product is priced in XAF/);
  assert.match(currencyNote({ country: "Côte d'Ivoire", currency: "XOF", saved }), /not converted from XAF/);
  assert.equal(currencyNote({ country: "Chad", currency: "XAF", saved }), "The official currency of Chad.");
});

test("Zimbabwe starts in ZWG and lets the merchant take USD without a warning", () => {
  for (const currency of ["ZWG", "USD"]) assert.match(currencyNote({ country: "Zimbabwe", currency }), /ZWG, and USD is also used/);
  assert.match(currencyNote({ country: "Zimbabwe", currency: "XAF" }), /uses ZWG, not XAF/);
  assert.match(currencyNote({ country: "Zambia", currency: "USD" }), /uses ZMW, not USD/);
});

test("each market's currency has its name and local symbol", () => {
  const plain = (s: string) => s.replace(/\s/g, " ");
  const shown: Record<string, [string, string, string]> = {
    XOF: ["XOF — West African CFA franc", "20 000 FCFA", "F CFA 20,000"],
    XAF: ["XAF — Central African CFA franc", "20 000 FCFA", "FCFA 20,000"],
    ZMW: ["ZMW — Zambian kwacha (K)", "20 000 K", "K 20,000"],
    TZS: ["TZS — Tanzanian shilling (TSh)", "20 000 TSh", "TSh 20,000"],
    CDF: ["CDF — Congolese franc (FC)", "20 000 FC", "FC 20,000"],
    ZWG: ["ZWG — Zimbabwe Gold (ZiG)", "20 000 ZiG", "ZiG 20,000"],
  };
  for (const [code, [label, french, english]] of Object.entries(shown)) {
    assert.equal(plain(currencyLabel(code)), label);
    assert.equal(plain(formatPrice(20000, code, "fr")), french);
    assert.equal(plain(formatPrice(20000, code, "en")), english);
    assert.equal(plain(formatAmount(20000, code, "en-US", { code: true })), `${code} 20,000`);
  }
});
