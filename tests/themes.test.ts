/** What a theme may never get wrong: readable text, photos that melt only where they are empty, honest pages. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { BLOCKS, filled, isEmpty, landingProblems, routineFrom } from "../src/lib/landing/blocks.ts";
import { addToCart, parseCart, putInCart } from "../src/lib/shop/cart.ts";
import { choose, firstChoice, linesOf, optionsOf } from "../src/lib/shop/choices.ts";
import { readEdge } from "../src/lib/shop/edge.ts";
import type { ShopVariant } from "../src/lib/shop/types.ts";
import type { Product } from "../src/lib/products/types.ts";
import { contrast, luminance, readyThemes, safeTint } from "../src/lib/themes/registry.ts";

const css = readFileSync("src/components/themes/theme.css", "utf8");
const tokens = (theme: string) => { const body = css.slice(css.indexOf(`[data-shop-theme="${theme}"]`)); return Object.fromEntries([...body.slice(0, body.indexOf("}")).matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2]])); };
const colours = (value: string) => value.match(/#[0-9a-f]{6}/g)!;

test("every theme is readable at the lightest and the darkest point of its colours (WCAG AA)", () => {
  for (const theme of readyThemes) {
    const t = tokens(theme.id);
    const backs = [t["--t-strong"], t["--t-paper"], "#ffffff", ...colours(t["--t-chosen"])];
    for (const back of backs) for (const text of [t["--ink"], t["--muted"]]) assert.ok(contrast(text, back) >= 4.5, `${theme.id}: ${text} on ${back} is ${contrast(text, back).toFixed(2)}`);
    for (const back of colours(t["--t-button"])) assert.ok(contrast(t["--t-on-button"], back) >= 4.5, `button ${back}`);
    for (const back of colours(t["--t-dark"])) assert.ok(contrast("#ffffff", back) >= 4.5 && contrast(t["--t-on-dark"], back) >= 4.5, `dark ${back}`);
    assert.ok(contrast(t["--danger"], t["--t-paper"]) >= 4.5 && contrast(t["--field-line"], "#ffffff") >= 3, "errors and field borders");
    // Whatever photo a merchant uploads, the page behind the text stays light.
    for (const edge of ["#000000", "#123456", "#ff0000", "#7f7f7f", "#bfe63b", "#f2ece1", "", "nonsense"]) { const tint = safeTint(edge, theme); assert.ok(contrast(t["--muted"], tint) >= 4.5, `${edge} became ${tint}`); }
  }
  assert.equal(safeTint("#f2ece1", readyThemes[0]), "#f2ece1");
  assert.ok(luminance("#ffffff") > 0.99);
});

test("a photo melts only where its edge is empty", () => {
  const picture = (paint: (x: number, y: number) => number) => { const d = new Uint8ClampedArray(64 * 64 * 4); for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { const v = paint(x, y); d.set([v, v, v, 255], (y * 64 + x) * 4); } return readEdge(d, 64, 64); };
  assert.deepEqual(picture((x, y) => (x > 20 && x < 44 && y > 15 && y < 50 ? 20 : 240)), { edge: "#f0f0f0", fade: "all" });
  assert.equal(picture((x, y) => (x < 10 && y > 15 && y < 50 ? 20 : 240)).fade, "band", "something touches a side");
  assert.equal(picture((x, y) => (y > 30 && x > 20 && x < 44 ? 20 : 240)).fade, "", "the product stands on the lower edge");
});

const v = (id: string, size: string, model: string, over: Partial<ShopVariant> = {}): ShopVariant => ({ id, color: "", size, model, price: 12000, compareAtPrice: null, soldOut: false, ...over });
const list = [v("a", "30", "Sèche"), v("b", "30", "Mixte"), v("c", "50", "Sèche", { price: 17000 }), v("d", "50", "Mixte", { price: 17000, soldOut: true }), v("e", "100", "Sèche", { soldOut: true })];
test("options say why they cannot be chosen, and never lead to one that is sold out", () => {
  const now = firstChoice(list);
  const [size, model] = optionsOf(list, now);
  assert.deepEqual(size.values.map((x) => [x.value, x.state, x.price]), [["30", "ok", 12000], ["50", "ok", 17000], ["100", "soldOut", 12000]]);
  assert.deepEqual(model.values.map((x) => x.state), ["ok", "ok"]);
  const mixed = choose(list, now, "model", "Mixte");
  assert.deepEqual(choose(list, mixed, "size", "50"), { color: "", size: "50", model: "Sèche" }, "50 / Mixte is sold out");
  assert.deepEqual(choose(list, now, "size", "100"), now);
  assert.equal(optionsOf(list, { color: "", size: "50", model: "Sèche" })[1].values[1].state, "soldOut");
  assert.deepEqual(linesOf({ id: "p", variants: list }, [now, now, { ...now, size: "50" }]), [{ id: "a", quantity: 2 }, { id: "c", quantity: 1 }]);
  assert.deepEqual(linesOf({ id: "p" }, [now, now]), [{ id: "p", quantity: 2 }]);
});

test("ordering again from the product page replaces, never doubles", () => {
  const [a, b, c] = [1, 2, 3].map((n) => `00000000-0000-4000-8000-00000000000${n}`);
  const cart = addToCart([{ id: a, quantity: 2 }], c, 1, b).lines;
  assert.deepEqual(putInCart(cart, [a, b], [{ id: b, quantity: 3 }]), [{ id: c, quantity: 1, from: b }, { id: b, quantity: 3 }]);
  assert.deepEqual(parseCart(JSON.stringify([{ id: a, quantity: 1, from: "<x>" }, { id: c, quantity: 1, from: b }])), [{ id: a, quantity: 1 }, { id: c, quantity: 1, from: b }]);
});

test("a landing page starts with the merchant's own words and leaves the rest to complete", () => {
  const product = { name: "Sérum", description: "Texture légère. Pour tous.", benefits: ["Pénètre vite : sans film gras", "Doux"], images: [{ id: "p0" }] } as unknown as Product;
  const blocks = routineFrom(product, { deliveryNote: "Abidjan en 48 h", returnsNote: "" }, "fr");
  const of = (t: string) => blocks.find((b) => b.type === t)!;
  assert.deepEqual([of("hero").title, of("hero").text, of("hero").photo], ["Sérum", "Texture légère.", "p0"]);
  assert.deepEqual(of("benefits").items, [{ title: "Pénètre vite", text: "sans film gras" }, { title: "Doux", text: "" }]);
  assert.ok(isEmpty(of("steps")), "no step is invented");
  assert.deepEqual(filled(of("faq")), [{ title: "Quand vais-je recevoir ma commande ?", text: "Abidjan en 48 h" }]);
  assert.ok(BLOCKS.every((b) => !["video", "reviews"].includes(b.type)), "nothing is offered that does not work yet");
  assert.deepEqual(landingProblems(blocks, { storeId: "s", shop: { status: "published" }, onSale: true }), []);
  assert.equal(landingProblems(blocks.filter((b) => b.type !== "form"), { storeId: "s", shop: { status: "draft" }, onSale: false }).length, 3);
});
