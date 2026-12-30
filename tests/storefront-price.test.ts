import assert from "node:assert/strict";
import { test } from "node:test";
import { discountPercent, formatPrice } from "../src/lib/storefront/price.ts";

const plain = (s: string) => s.replace(/\u00a0/g, " ");

test("French pages print prices the French way", () => {
  assert.equal(plain(formatPrice(20000, "XOF", "fr")), "20 000 FCFA");
  assert.equal(plain(formatPrice(1250000, "XAF", "fr")), "1 250 000 FCFA");
  assert.equal(plain(formatPrice(150000, "GNF", "fr")), "150 000 GNF");
  assert.equal(plain(formatPrice(19.5, "EUR", "fr")), "19,50 €");
});

test("a French price never wraps and uses one kind of space", () => {
  assert.doesNotMatch(formatPrice(20000, "XOF", "fr"), /[ \u202f]/);
});

test("English pages keep the format they had", () => {
  const before = new Intl.NumberFormat("en-US", { style: "currency", currency: "XOF", maximumFractionDigits: 0 }).format(20000);
  assert.equal(formatPrice(20000, "XOF", "en"), before);
  assert.equal(formatPrice(12.5, "USD", "en"), "$12.50");
});

test("a discount shows only when it is real", () => {
  assert.equal(discountPercent(20000, 25000), 20);
  assert.equal(discountPercent(20000, null), 0);
  assert.equal(discountPercent(20000, 20000), 0);
  assert.equal(discountPercent(20000, 15000), 0);
});
