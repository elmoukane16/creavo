/** What a theme may never get wrong: readable text, photos that melt only where they are empty, honest pages. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { answersOf, blocksFor, changeModel, choiceOf, clarity, filled, heaviest, isEmpty, landingProblems, modelFor, pairsOf, rewritten, routineFrom, withAnswers, withParcelPhoto, wouldLose } from "../src/lib/landing/blocks.ts";
import { openingOf, promises, wordsOf } from "../src/lib/landing/words.ts";
import { parcelPhoto, piecePhotos } from "../src/lib/landing/parcel.ts";
import { clock, videoProblem } from "../src/lib/landing/video.ts";
import { addToCart, parseCart, putInCart } from "../src/lib/shop/cart.ts";
import { choose, firstChoice, linesOf, optionsOf } from "../src/lib/shop/choices.ts";
import { themeLabels } from "../src/lib/shop/labels-theme.ts";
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
    const value = (name: string): string => { const v = t[name], other = /^var\((--[\w-]+)\)$/.exec(v ?? ""); return other ? value(other[1]) : v; };
    for (const [back, text] of [["--t-plus", "--t-on-plus"], ["--t-pill", "--t-on-pill"], ...(t["--t-hero-button"] ? [["--t-hero-button", "--t-on-hero-button"]] : [])]) for (const c of colours(value(back))) assert.ok(contrast(value(text), c) >= 4.5, `${theme.id}: ${text} on ${c}`);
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
  const blocks = routineFrom({ ...product, features: [] }, "fr");
  const of = (t: string) => blocks.find((b) => b.type === t)!;
  assert.deepEqual([of("hero").title, of("hero").text, of("hero").photo], ["Vous cherchez un objet vraiment pratique ?", "Alors regardez bien ce petit sérum.", "p0"]);
  assert.deepEqual(filled(of("show")).map((i) => [i.title, i.text]), [["Pénètre vite", "sans film gras"], ["Doux", ""]]);
  assert.equal(of("show").text, "Texture légère.");
  const mine = { ...of("show"), text: "Mes mots" }, again = routineFrom({ ...product, features: [] }, "fr").find((b) => b.type === "show");
  assert.deepEqual([wouldLose(mine, again), wouldLose(of("show"), again), rewritten({ ...mine, photo: "x" }, again!).photo, rewritten(mine, again!).text], [true, false, "x", "Texture légère."], "words typed by hand are never replaced in silence");
  assert.ok(isEmpty(of("compare")) && isEmpty(of("more")) && isEmpty(of("reviews")), "no problem, no question and no review is invented");
  assert.ok(!isEmpty(of("more"), { delivery: true }), "the delivery answer comes from the shop");
  assert.deepEqual(blocks.map((b) => b.type), ["hero", "compare", "show", "reviews", "offers", "form", "more"]);
  const told = withAnswers(blocks, { hook: "Votre crème colle ?", reply: "", problems: ["Ça colle", ""], changes: ["Là, non", "Un flacon"], use: "Trois gouttes.", questions: [{ title: "Peau sensible ?", text: "" }, { title: "Combien ?", text: "30 ml" }], box: "Le flacon" }, "fr");
  const now = (t: string) => told.find((b) => b.type === t)!;
  assert.equal(now("hero").title, "Votre crème colle ?");
  assert.equal(pairsOf(now("compare")).length, 1, "a solution without its problem stays hidden");
  assert.deepEqual(filled(now("more")).map((i) => i.title), ["Ce qu’il y a dans le colis", "Combien ?"], "a question without an answer stays hidden");
  assert.deepEqual(answersOf(told, "fr").box, "Le flacon");
  assert.deepEqual(clarity(told, { guarantees: 1, photos: 2, screens: 5.4, delivery: true }, "fr").filter((c) => !c.ok).map((c) => c.label), ["Size and care", "At least 3 photos", "5 screens at most"]);
  assert.equal(heaviest({ hero: 800, compare: 900, steps: 300, more: 400 }), "steps", "what was added by hand goes first");
});

test("the page promises only what was ticked, and keeps one tone", () => {
  const w = wordsOf("fr");
  assert.deepEqual(promises({}, w), []);
  assert.deepEqual(promises({ cod: true, damaged: true, exchange: 7 }, w), ["Vous ne payez rien maintenant", "Abîmé ? Ne le payez pas", "Vous pouvez l’échanger sous 7 jours"]);
  assert.equal(wordsOf("fr", { tu: true, we: true }).show, "Laisse-nous te le montrer");
  assert.deepEqual([w.placedCall, wordsOf("fr", { we: true }).placedCall, wordsOf("fr", { we: true }).call], ["Je vous appelle pour confirmer la livraison.", "On vous appelle pour confirmer la livraison.", "On vous appelle avant de livrer."]);
  assert.ok(!/\bnous\b(?! )|^nous/i.test(wordsOf("fr", { we: true }).placedCall));
  const all = (v: object) => Object.values(wordsOf("fr", v)).map((x) => (typeof x === "function" ? (x as (a: unknown, b: unknown) => string)("2", "3") : x)).join(" ");
  assert.ok(!/\b(vous|votre)\b/i.test(all({ tu: true })), "never vous in a page that says tu");
  assert.ok(!/incroyable|révolutionnaire|vite|dernière chance|garanti/i.test(all({})), "no slogan, no pressure");
  assert.deepEqual(Object.keys(wordsOf("en")).sort(), Object.keys(wordsOf("fr")).sort());
});

test("a page cannot go online without its form, its title or its shop", () => {
  const blocks = routineFrom({ name: "Sérum", description: "", benefits: [], features: [], images: [] } as unknown as Product, "fr");
  assert.deepEqual(landingProblems(blocks, { storeId: "s", shop: { status: "published" }, onSale: true }), []);
  assert.equal(landingProblems(blocks.filter((b) => b.type !== "form"), { storeId: "s", shop: { status: "draft" }, onSale: false }).length, 3);
});

test("sentences about a product sound like a person", () => {
  const said = (name: string) => openingOf("fr", "gadget", name).text;
  assert.deepEqual(["Gel visage", "Crème solaire", "Huile visage", "Écouteurs sans fil", "Appareil photo", "Canapé 3 places", "Armoire", "Zorblax 3000"].map(said), ["Alors regardez bien ce petit gel.", "Alors regardez bien cette petite crème.", "Alors regardez bien cette petite huile.", "Alors regardez bien ces petits écouteurs.", "Alors regardez bien ce petit appareil.", "Alors regardez bien ce canapé.", "Alors regardez bien cette armoire.", "Alors regardez bien ce produit."]);
  const agrees = (name: string) => { const x = wordsOf("fr", {}, name); return [x.withThis, x.want, x.send]; };
  assert.deepEqual(agrees("Lampe de chevet"), ["Avec celle-ci", "Oui, je veux la mienne", "Oui, je la commande"]); assert.deepEqual(agrees("Écouteurs sans fil"), ["Avec ceux-ci", "Oui, je veux les miens", "Oui, je les commande"]); assert.deepEqual(agrees("Zorblax"), ["Avec celui-ci", "Oui, je veux le mien", "Oui, je le commande"]);
  assert.deepEqual(["enceintes", "flacons"].map(themeLabels.fr.howMany), ["Combien d’enceintes ?", "Combien de flacons ?"]);
  const w = wordsOf("fr");
  assert.deepEqual(["Crème solaire", "Gel visage", "Lunettes de soleil", "Zorblax"].map(w.sameParcel), ["Elle part dans le même colis, sans frais en plus.", "Il part dans le même colis, sans frais en plus.", "Elles partent dans le même colis, sans frais en plus.", "Ça part dans le même colis, sans frais en plus."]);
  assert.deepEqual([w.withExtra("Crème solaire"), wordsOf("fr", { we: true }).withExtra("Huile visage"), w.withExtra("Zorblax")], ["Je vous mets aussi la crème solaire ?", "On vous mets aussi l’huile visage ?".replace("mets", "met"), "Zorblax, en plus ?"]);
});

test("the three models: what each one shows, and changing model never loses a word", () => {
  const product = { name: "Mixeur", description: "380 ml.", benefits: [], features: [], category: "", images: [{ id: "p0" }, { id: "p1" }] } as unknown as Product, types = (m: "routine" | "choix" | "demonstration") => blocksFor(m, product, "fr", {}, ["Jaune", "Bleu"]).map((b) => b.type).join();
  assert.deepEqual([types("routine"), types("choix"), types("demonstration")], ["hero,compare,show,reviews,offers,form,more", "hero,choice,compare,reviews,offers,form,more", "hero,show,compare,box,reviews,offers,form,more"]);
  const routine = withAnswers(blocksFor("routine", product, "fr"), { hook: "Mon accroche ?", reply: "", problems: ["a", ""], changes: ["b", ""], use: "Vous appuyez.", questions: [], box: "Le mixeur, le câble" }, "fr");
  const choix = changeModel(routine, blocksFor("choix", product, "fr", {}, ["Jaune", "Bleu"]));
  assert.equal(choix[0].title, "Mon accroche ?"); assert.deepEqual(choix.filter((b) => b.hidden).map((b) => [b.type, b.text]), [["show", "Vous appuyez."]]);
  const back = changeModel(choix, blocksFor("routine", product, "fr"));
  assert.deepEqual(back.map((b) => [b.type, !!b.hidden]), routine.map((b) => [b.type, false])); assert.equal(back[2].text, "Vous appuyez.");
  // In the Demonstration model the parcel has its own section, one line for each thing.
  const demo = withAnswers(blocksFor("demonstration", product, "fr"), { ...answersOf(routine, "fr"), box: "Le mixeur, le câble, la notice" }, "fr"), box = demo.find((b) => b.type === "box")!;
  assert.deepEqual(filled(box).map((i) => i.title), ["Le mixeur", "Le câble", "La notice"]); assert.equal(answersOf(demo, "fr").box, "Le mixeur, Le câble, La notice"); assert.ok(!demo.find((b) => b.type === "more")!.items!.some((i) => /colis/.test(i.title)));
  const v = (color: string, imageId: string | null) => ({ color, size: "", model: "", imageId });
  assert.deepEqual([modelFor([]), modelFor([v("Jaune", "a"), v("Bleu", "b")]), modelFor([v("Jaune", "a"), v("Bleu", "a")]), modelFor([v("Jaune", null), v("Bleu", null)])], ["routine", "choix", "routine", "routine"]);
  assert.deepEqual(choiceOf([v("Jaune", "a"), v("Jaune", "b")]), null);
  assert.equal(isEmpty({ id: "s", type: "show", video: "x" }), false);
});

test("a video that is too heavy or of another kind is refused before it is sent", () => {
  assert.equal(videoProblem({ type: "video/mp4", size: 1e6 }), ""); assert.ok(videoProblem({ type: "video/quicktime", size: 1e6 })); assert.ok(videoProblem({ type: "video/mp4", size: 11e6 })); assert.deepEqual([clock(32), clock(75)], ["0:32", "1:15"]);
});

test("in the parcel: the buyer's own pieces in their own colour, or no picture", () => {
  const v = (color: string, photo: number | null) => ({ color, size: "", model: "", photo }) as unknown as ShopVariant, c = (color: string) => ({ color, size: "", model: "" }), idOf = (n: number | null | undefined) => (n == null ? undefined : `p${n}`);
  const list = [v("Jaune", 0), v("Bleu", 1), v("Corail", 2)], of = (colors: string[], variants = list) => piecePhotos({ count: colors.length, pieces: colors.map(c), variants }, "main", idOf);
  assert.deepEqual([of(["Bleu"]), of(["Jaune", "Corail"]), of(["Jaune", "Jaune", "Bleu"])], [["p1"], ["p0", "p2"], ["p0", "p0", "p1"]]);
  assert.deepEqual(of(["Jaune"], [v("Jaune", 0), v("Bleu", 0)]), [], "one photo for two colours shows both");
  assert.deepEqual(of(["Jaune", "Bleu"], [v("Jaune", 0), v("Bleu", null)]), [], "never half of the order");
  assert.deepEqual(piecePhotos({ count: 2, pieces: [c(""), c("")], variants: [] }, "main", idOf), ["main", "main"]); assert.deepEqual(piecePhotos({ count: 1, pieces: [c("")], variants: [] }, undefined, idOf), []);
  const shot = { photo: "p4", shows: "Bleu" }, sees = (colors: string[], b: { photo?: string; shows?: string } = shot) => parcelPhoto(b, { count: colors.length, pieces: colors.map(c), variants: list });
  assert.deepEqual([sees(["Bleu"]), sees(["Jaune"]), sees(["Bleu", "Bleu"]), sees(["Bleu"], { photo: "p4" })], ["p4", undefined, undefined, undefined]);
});

test("a photo of the parcel goes to its own section, or to the folded answer", () => {
  const product = { name: "Écouteurs", description: "", benefits: [], features: [], category: "", images: [{ id: "p0" }] } as unknown as Product;
  const routine = withParcelPhoto(blocksFor("routine", product, "fr"), "p1", "fr", "Noir").find((b) => b.type === "more")!.items!.find((i) => /colis/.test(i.title))!, demo = withParcelPhoto(blocksFor("demonstration", product, "fr"), "p1", "fr", "Noir").find((b) => b.type === "box")!;
  assert.deepEqual([routine.photo, routine.shows, demo.photo, demo.shows], ["p1", "Noir", "p1", "Noir"]);
});
