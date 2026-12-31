import assert from "node:assert/strict";
import { test } from "node:test";
import type { Store } from "../src/lib/commerce/types.ts";
import type { Product, ProductImage } from "../src/lib/products/types.ts";
import { hiddenReason, mediaPlan, missingToPublish, newStorefront, shopErrors, type ShopEntry } from "../src/lib/shop/builder.ts";

const store: Store = { id: "00000000-0000-4000-8000-000000000001", name: "Boutique Awa", domain: "", platform: "", currency: "XOF", status: "active" };
const image = (id: string) => ({ id, name: id, url: "x", size: 1, type: "image/webp" }) as ProductImage;
const product = (over: Partial<Product> = {}) => ({ id: "p", status: "active", currency: "XOF", images: [image("a"), image("b")], ...over }) as Product;
const entry = (over: Partial<ShopEntry> = {}): ShopEntry => ({ storeId: store.id, productId: "p", visible: true, featured: false, soldOut: false, position: 0, media: [], ...over });
const m = (id: string) => ({ id, s: `${id}-s`, l: `${id}-l` });

test("a new shop starts private with a valid address", () => {
  const s = newStorefront(store);
  assert.deepEqual([s.slug, s.status, shopErrors(s)], ["boutique-awa", "draft", []]);
  for (const name of ["Ô", "متجر", "x".repeat(80), "a ".repeat(40)]) assert.deepEqual(shopErrors(newStorefront({ ...store, name })), [], name);
});
test("everything buyers need is asked for before publishing", () => {
  const s = newStorefront(store);
  assert.equal(missingToPublish(s, { ...store, status: "inactive" }, 0).length, 5);
  assert.deepEqual(missingToPublish({ ...s, whatsapp: "+221 77 000 00 00", deliveryNote: "x", returnsNote: "y" }, store, 1), []);
  assert.equal(missingToPublish({ ...s, phone: " ", deliveryNote: " ", returnsNote: "y" }, store, 1).length, 2);
});
test("unreadable colours, bad addresses and numbers are refused", () => {
  for (const patch of [{ accent: "#ffff00" }, { slug: "a" }, { slug: "Été" }, { phone: "call me" }, { whatsapp: "12" }, { whatsapp: "77 000 00 00" }]) assert.equal(shopErrors({ ...newStorefront(store), ...patch }).length, 1, JSON.stringify(patch));
});
test("a hidden product always says why", () => {
  assert.equal(hiddenReason(product(), entry(), "XOF"), "");
  for (const [p, e] of [[{ status: "archived" }, {}], [{ currency: "EUR" }, {}], [{ images: [] }, {}], [{}, { visible: false }]] as const) assert.ok(hiddenReason(product(p as Partial<Product>), entry(e), "XOF"));
});
test("public photo copies follow the product exactly", () => {
  const first = mediaPlan(entry(), product(), true);
  assert.deepEqual([first.make.map((i) => i.id), first.drop, first.changed], [["a", "b"], [], true]);
  const replaced = mediaPlan(entry({ media: [m("a"), m("old")] }), product(), true);
  assert.deepEqual([replaced.make.map((i) => i.id), replaced.kept, replaced.drop], [["b"], [m("a")], [m("old")]]);
  assert.equal(mediaPlan(entry({ media: [m("a"), m("b")] }), product(), true).changed, false);
  assert.equal(mediaPlan(entry({ media: [m("b"), m("a")] }), product(), true).changed, true);
  assert.deepEqual(mediaPlan(entry({ media: [m("a"), m("b")] }), product(), false).drop.length, 2);
  assert.equal(mediaPlan(entry(), product(), false).changed, false);
});
