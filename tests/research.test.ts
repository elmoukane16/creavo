import "./support/app-modules.mjs";
import assert from "node:assert/strict";
import { test } from "node:test";

const { CRITERIA, profitOf, profitRating, scoreOf, verdictOf } = await import("../src/lib/research/score.ts");
const { MARKETS, marketNames, readFact, searchLinks, factText } = await import("../src/lib/research/markets.ts");
const { filterResearch, forCountry, newResearch, parseAmount, readDraft, sourceError, toDraft, toProduct } = await import("../src/lib/research/draft.ts");
const { currencyOf } = await import("../src/lib/currency.ts");

const costs = { price: 20000, unitCost: 6000, deliveryCost: 2000, failedCost: 1000, adCost: 1500, deliveryRate: 60 };
const rated = { problem: 5, demand: 5, competition: 5, delivery: 5, video: 5 };
const both = [{ kind: "demand" as const }, { kind: "competition" as const }];

test("criteria add up to 100 points", () => assert.equal(CRITERIA.reduce((s, c) => s + c.weight, 0), 100));

test("profit counts refused deliveries and ads on every order placed", () => {
  // 60 x 12,000 kept - 40 x 1,000 refused - 100 x 1,500 ads = 530,000
  const p = profitOf(costs)!;
  assert.equal(p.per100, 530_000);
  assert.ok(Math.abs(p.margin - 530_000 / 1_200_000) < 1e-9);
  assert.ok(Math.abs(p.perDelivered - 8833.33) < 0.01);
});

test("a missing cost gives no profit, and zero is a real answer", () => {
  for (const key of Object.keys(costs)) assert.equal(profitOf({ ...costs, [key]: null }), null, key);
  assert.ok(profitOf({ ...costs, adCost: 0 }));
});

test("profit rating steps", () => {
  assert.deepEqual([-0.1, 0, 0.01, 0.1, 0.2, 0.3, 0.4, 0.9].map(profitRating), [0, 0, 1, 2, 3, 4, 5, 5]);
});

test("demand and competition earn nothing without a source", () => {
  const without = scoreOf({ ...costs, ratings: rated }, [{ kind: "supplier" }]);
  assert.equal(without.possible, 65);
  assert.equal(without.complete, false);
  assert.equal(verdictOf(without), null);
  const withBoth = scoreOf({ ...costs, ratings: rated }, both);
  assert.deepEqual([withBoth.points, withBoth.possible, withBoth.complete], [100, 100, true]);
  assert.equal(verdictOf(withBoth)?.label, "Worth testing");
});

test("a product that loses money is never recommended", () => {
  const s = scoreOf({ ...costs, unitCost: 19000, ratings: rated }, both);
  assert.equal(s.points, 75);
  assert.equal(verdictOf(s)?.label, "Loses money at these costs");
});

test("the seven countries match the currency table and get only their own links", () => {
  assert.equal(marketNames.length, 7);
  for (const c of marketNames) {
    assert.ok(currencyOf(c), c);
    const links = searchLinks(c, "fer à lisser & co");
    for (const l of links) { assert.equal(new URL(l.url).protocol, "https:"); assert.ok(!l.url.includes(" ")); }
    assert.ok(links.some((l) => l.url.includes(`country=${MARKETS[c].iso2}`)));
    for (const kind of ["demand", "competition", "problem", "supplier"]) assert.ok(links.some((l) => l.kind === kind), `${c} ${kind}`);
  }
  assert.ok(!searchLinks("Chad", "x").some((l) => /jumia|coinafrique/i.test(l.url)));
  assert.deepEqual(searchLinks("France", "x"), []);
  assert.deepEqual(searchLinks("Chad", "  "), []);
  assert.ok(searchLinks("Chad", "a&country=FR")[0].url.includes("q=a%26country%3DFR"));
});

test("World Bank answers: only a clear number for the right country is a fact", () => {
  const body = (row: object) => [{ page: 1 }, [row]];
  const ok = { countryiso3code: "TCD", date: "2024", value: 12.6 };
  assert.deepEqual(readFact("IT.NET.USER.ZS", "TCD", body(ok)), { id: "IT.NET.USER.ZS", label: "Use the internet", value: 12.6, year: "2024", url: "https://data.worldbank.org/indicator/IT.NET.USER.ZS?locations=TD" });
  for (const bad of [body({ ...ok, value: null }), body({ ...ok, countryiso3code: "SEN" }), [{ message: "error" }], null, "x"]) assert.equal(readFact("IT.NET.USER.ZS", "TCD", bad), null);
  assert.equal(factText("SP.POP.TOTL", 21003705), "21 million");
});

test("amounts as people type them", () => {
  for (const t of ["20000", "20 000", "20,000", "20.000", "20\u202f000"]) assert.equal(parseAmount(t), 20000, t);
  assert.equal(parseAmount("12,5"), 12.5);
  assert.equal(parseAmount(" "), null);
  for (const t of ["abc", "-5", "1e9", "5%"]) assert.ok(Number.isNaN(parseAmount(t)), t);
});

const saved = { ...newResearch("Neck massager", "Chad"), ...costs, id: "r", productId: null, createdAt: "", updatedAt: "", solution: "Relaxes the neck", painPoints: ["Too loud"], ratings: rated };

test("the form gives back exactly what was saved, and names what is wrong", () => {
  const { id: _i, productId: _p, createdAt: _c, updatedAt: _u, ...input } = saved;
  assert.deepEqual(readDraft(toDraft(saved)), { input, errors: {} });
  const d = toDraft(saved);
  const { errors } = readDraft({ ...d, name: " ", costs: { ...d.costs, price: "0", deliveryRate: "140", adCost: "x" } });
  assert.deepEqual(Object.keys(errors).sort(), ["adCost", "deliveryRate", "name", "price"]);
});

test("another country starts without prices, market ratings or the old currency", () => {
  const copy = forCountry(saved, "Zambia");
  assert.deepEqual([copy.currency, copy.price, copy.unitCost, copy.stage], ["ZMW", null, null, "idea"]);
  assert.deepEqual(copy.ratings, { problem: 5, delivery: 5, video: 5 });
  assert.equal(copy.solution, "Relaxes the neck");
});

test("a source needs words, a real link and a day that has come", () => {
  const ok = { kind: "demand" as const, finding: "4 sellers", url: "https://www.jumia.sn/x", seenOn: "2027-01-01" };
  assert.equal(sourceError(ok, "2027-01-01"), null);
  for (const bad of [{ finding: " " }, { url: "jumia.sn" }, { url: "javascript:alert(1)" }, { url: "https://x" }, { seenOn: "2027-01-02" }, { seenOn: "" }]) assert.ok(sourceError({ ...ok, ...bad }, "2027-01-01"), JSON.stringify(bad));
});

test("the product draft keeps the country's currency and language", () => {
  const p = toProduct(saved);
  assert.deepEqual([p.currency, p.targetLanguage, p.status, p.price, p.images.length], ["XAF", "French", "draft", 20000, 0]);
  assert.equal(toProduct({ ...saved, targetCountry: "Zambia" }).targetLanguage, "English");
  assert.throws(() => toProduct({ ...saved, price: null }), /price/);
});

test("search looks through the analysis too", () => {
  const list = [saved, { ...saved, id: "2", name: "Lamp", painPoints: [], solution: "", targetCountry: "Senegal", stage: "chosen" as const }];
  assert.deepEqual(filterResearch(list, { q: "LOUD", country: "", stage: "" }).map((r) => r.id), ["r"]);
  assert.deepEqual(filterResearch(list, { q: "", country: "Senegal", stage: "chosen" }).map((r) => r.id), ["2"]);
});
