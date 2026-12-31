import { test } from "node:test";
import assert from "node:assert/strict";
import { suggestCurrency, type CurrencySources } from "../src/lib/commerce/currency.ts";
import { CURRENCIES, currencyOptions } from "../src/lib/currency.ts";

const none: CurrencySources = { orders: [], stores: [], pages: [], products: [] };
const pick = (sources: Partial<CurrencySources>, storeId: string | null = null) => suggestCurrency({ ...none, ...sources }, storeId).currency;

test("a new order follows the latest order, whatever the currency", () => {
  for (const currency of [...Object.keys(CURRENCIES), "KES"]) {
    assert.equal(pick({ orders: [{ currency, storeId: null }, { currency: "USD", storeId: null }], products: [{ currency: "USD" }] }), currency);
  }
});

test("without orders it follows the products", () => {
  assert.equal(pick({ products: [{ currency: "XAF" }, { currency: "XAF" }] }), "XAF");
  assert.equal(pick({ products: [{ currency: "EUR" }, { currency: "XOF" }, { currency: "XOF" }] }), "XOF");
  assert.equal(pick({ stores: [{ id: "s", currency: "GNF" }] }), "GNF");
});

test("a chosen store decides, even when the latest order elsewhere was in USD", () => {
  const stores = [{ id: "s", currency: "XAF" }];
  const elsewhere = { currency: "USD", storeId: "other" };
  assert.equal(pick({ stores, orders: [elsewhere] }, "s"), "XAF");
  assert.equal(pick({ stores, orders: [elsewhere, { currency: "XOF", storeId: "s" }] }, "s"), "XOF");
});

test("a store left on USD by default still follows what it sells in", () => {
  const stores = [{ id: "s", currency: "USD" }];
  assert.equal(pick({ stores, pages: [{ currency: "XAF", storeId: "s" }] }, "s"), "XAF");
  assert.equal(pick({ stores, pages: [{ currency: "XAF", storeId: "other" }] }, "s"), "USD");
});

test("a new store follows what is already in use, and only copies other stores when they agree", () => {
  const stores = [{ id: "a", currency: "XAF" }, { id: "b", currency: "XAF" }];
  assert.equal(pick({ stores }), "XAF");
  assert.equal(pick({ stores: [...stores, { id: "c", currency: "USD" }] }), "");
  assert.equal(pick({ stores: [{ id: "c", currency: "USD" }], products: [{ currency: "XAF" }] }), "XAF");
});

test("with nothing to go by, no currency is assumed", () => {
  assert.equal(pick({}), "");
  assert.equal(pick({}, "missing"), "");
  assert.equal(pick({ stores: [{ id: "a", currency: "USD" }, { id: "b", currency: "XAF" }] }), "");
});

test("the form offers an order's own currency even when it is not in the usual list", () => {
  assert.deepEqual(currencyOptions("XAF", ""), Object.keys(CURRENCIES));
  assert.deepEqual(currencyOptions("KES", "KES"), [...Object.keys(CURRENCIES), "KES"]);
});
