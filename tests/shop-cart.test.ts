import assert from "node:assert/strict";
import { test } from "node:test";
import { addToCart, cartCount, parseCart, priceCart, setQuantity } from "../src/lib/shop/cart.ts";
import { contrastWithWhite, isReadableAccent } from "../src/lib/shop/colors.ts";
import { categoryName, categorySlug, shopLabels } from "../src/lib/shop/labels.ts";
import { categories } from "../src/lib/products/options.ts";

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

test("a damaged or tampered stored cart never breaks the shop", () => {
  for (const raw of [null, "", "nope", "{}", "5", '[null,1,"x",{}]', `[{"id":"${id(1)}","quantity":0}]`, `[{"id":"${id(1)}","quantity":1.5}]`]) assert.deepEqual(parseCart(raw), [], String(raw));
  assert.deepEqual(parseCart(JSON.stringify([{ id: id(1), quantity: 99, price: 1 }, { id: id(1), quantity: 2 }])), [{ id: id(1), quantity: 10 }]);
  assert.equal(parseCart(JSON.stringify(Array.from({ length: 30 }, (_, i) => ({ id: id(i), quantity: 1 })))).length, 20);
});
test("adding joins the same product and respects the limits", () => {
  let { lines } = addToCart([], id(1), 2);
  ({ lines } = addToCart(lines, id(1), 9));
  assert.deepEqual(lines, [{ id: id(1), quantity: 10 }]);
  const twenty = Array.from({ length: 20 }, (_, i) => ({ id: id(i), quantity: 1 }));
  assert.equal(addToCart(twenty, id(50), 1).full, true);
  assert.equal(addToCart(twenty, id(3), 1).full, false);
  assert.deepEqual(setQuantity(lines, id(1), 0), []);
  assert.equal(cartCount(twenty), 20);
});
test("totals match the database's exact arithmetic, and unavailable products are set apart", () => {
  const p = (n: number, price: number, soldOut = false) => ({ id: id(n), price, soldOut });
  const r = priceCart([1, 2, 3, 4].map((n) => ({ id: id(n), quantity: 3 })), [p(1, 0.1), p(2, 19.99), p(3, 5, true)]);
  assert.equal(r.total, 60.27);
  assert.deepEqual(r.gone.map((g) => [g.id, g.product?.price ?? null]), [[id(3), 5], [id(4), null]]);
});
test("shop colours must keep white text readable", () => {
  assert.ok(isReadableAccent("#b8470f") && isReadableAccent("#000000"));
  for (const bad of ["#ffff00", "#f07842", "red", "#FFF"]) assert.ok(!isReadableAccent(bad), bad);
  assert.equal(Math.round(contrastWithWhite("#000000")), 21);
});
test("every category has a French name and its own address", () => {
  for (const c of categories) assert.notEqual(categoryName(c, "fr"), c, c);
  assert.equal(new Set(categories.map(categorySlug)).size, categories.length);
  assert.deepEqual(Object.keys(shopLabels.fr).sort(), Object.keys(shopLabels.en).sort());
});
