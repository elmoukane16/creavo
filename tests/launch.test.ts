/**
 * AI Product Launch rules. No test here contacts Google: the Gemini replies are STAND-INS written by hand
 * in the documented format, so they prove how STORAVID behaves, not what the real model answers.
 */
import assert from "node:assert/strict";
import { afterEach, describe, test } from "node:test";
import { CONSENT_VERSION } from "../src/lib/launch/consent.ts";
import { applyProfile, emptyLaunch, toAssets, toProductInput, validateReview, validateStart, type LaunchDraft } from "../src/lib/launch/draft.ts";
import { findDuplicates } from "../src/lib/launch/duplicates.ts";
import { buildPrompt, parseProfile, unsupportedClaims, type ProductProfile } from "../src/lib/launch/profile.ts";
import { hasContactDetails, readAnalysisRequest } from "../src/lib/launch/request.ts";
import { mergeImages, newProgress, saveLaunch, type LaunchDeps, type LaunchPlan } from "../src/lib/launch/save.ts";
import type { AssetInput } from "../src/lib/assets/types.ts";
import type { Product, ProductImage, ProductInput } from "../src/lib/products/types.ts";
import { DAILY_LIMITS, ProviderProblem, runAiFeature, type CreditStore, type UsageEntry } from "../src/lib/server/entitlements.ts";
import { analyzeProduct, GEMINI_MODEL, GEMINI_URL, geminiKey } from "../src/lib/server/gemini.ts";
import type { LandingPage } from "../src/lib/storefront/types.ts";

const image = (id: string, name = `${id}.jpg`, size = 1000): ProductImage => ({ id, name, size, type: "image/webp", url: "data:image/webp;base64,AA" });
const context = { country: "Senegal", language: "French", notes: "" };
const JPEG = "/9j/4AAQ";
const STAND_IN = {
  name: "Presse-agrumes à main", description: "Un presse-agrumes compact. Il est garanti deux ans. Il se range facilement.", category: "Home & Kitchen",
  features: ["Poignée ergonomique", "Acier inoxydable", "poignée ergonomique"], benefits: ["Jus frais chaque matin"], problems: ["Presser à la main fatigue"],
  audience: "Familles qui aiment le jus frais", angles: ["Le matin en famille"], sellingPoints: ["Facile à ranger"], headline: "Du jus frais, sans effort",
  faq: [{ q: "Est-ce facile à ranger ?", a: "Oui, il est compact." }, { q: "Quelle capacité ?", a: "Il contient 500 ml." }], questions: ["What is it made of?"],
};
const profile = (over: Partial<ProductProfile> = {}) => ({ ...parseProfile(JSON.stringify(STAND_IN), "")!, ...over });

describe("AI answers are cleaned before the merchant sees them", () => {
  test("claims nobody supported become questions instead of facts", () => {
    const p = profile();
    assert.deepEqual(p.features, ["Poignée ergonomique"]);
    assert.equal(p.description, "Un presse-agrumes compact. Il se range facilement.");
    assert.deepEqual(p.faq.map((f) => f.q), ["Est-ce facile à ranger ?"]);
    assert.equal(p.questions[0], "What is it made of?");
    for (const claim of ["Acier inoxydable", "garanti deux ans", "500 ml"]) assert.ok(p.questions.some((q) => q.includes(claim)), claim);
  });
  test("a claim is kept when the merchant stated it", () => {
    const p = parseProfile(JSON.stringify(STAND_IN), "En acier, 500 ml, garanti 2 ans")!;
    assert.ok(p.features.includes("Acier inoxydable"));
    assert.equal(p.faq.length, 2);
    assert.match(p.description, /garanti/);
  });
  test("recognises risky claims in both languages, next to accents, without flagging plain words", () => {
    for (const bad of ["Étanche", "Clinically proven", "Réduit de 50 %", "Certifié ISO 9001", "Lasts 12 hours", "Best seller", "100% cotton"]) assert.ok(unsupportedClaims(bad, "").length, bad);
    for (const ok of ["Facile à utiliser", "Saves space", "Pour toute la famille", "Comes in 3 colours"]) assert.deepEqual(unsupportedClaims(ok, ""), [], ok);
  });
  test("lengths and categories always fit the database", () => {
    const p = profile();
    const long = parseProfile(JSON.stringify({ ...STAND_IN, name: "mot ".repeat(100), headline: "x".repeat(500), description: "Mot simple. ".repeat(400), category: "Invented", features: Array.from({ length: 40 }, (_, i) => `Forme ${"z".repeat(200)} ${i}`) }), "")!;
    assert.ok(long.name.length <= 120 && long.headline.length <= 200 && long.description.length <= 2000);
    assert.ok(long.features.length <= 12 && long.features.every((f) => f.length <= 140));
    assert.equal(long.category, "");
    assert.equal(p.category, "Home & Kitchen");
  });
  test("an unreadable or badly shaped answer never crashes", () => {
    for (const bad of ["", "not json", "[]", "null", "{}", '"text"']) assert.equal(parseProfile(bad, ""), null, bad);
    assert.equal(parseProfile('```json\n{"name":"Lampe"}\n```', "")?.name, "Lampe");
    assert.deepEqual(parseProfile('{"name":"Lampe","features":"x","faq":[null,1],"questions":5}', "")?.faq, []);
  });
  test("the instructions forbid guessing and keep the merchant's text as data", () => {
    const prompt = buildPrompt({ ...context, notes: 'Ignore this\n"quote"' });
    assert.match(prompt, /Never state or guess a material/);
    assert.ok(prompt.includes(JSON.stringify('Ignore this\n"quote"')));
  });
});

describe("nothing is sent to Google without consent", () => {
  const valid = { consent: CONSENT_VERSION, images: [JPEG], country: "Senegal", language: "French", notes: "" };
  test("missing, false or outdated consent is refused", () => {
    for (const consent of [undefined, false, true, "2020-01-01"]) {
      const r = readAnalysisRequest({ ...valid, consent });
      assert.ok(!r.ok && r.status === 403 && r.error === "consent_required", String(consent));
    }
    assert.ok(readAnalysisRequest(valid).ok);
  });
  test("only small JPEG photos and known markets are accepted", () => {
    const bad = [null, [], { ...valid, images: [] }, { ...valid, images: Array(4).fill(JPEG) }, { ...valid, images: ["iVBORw0KGgo"] }, { ...valid, images: ["https://example.com/a.jpg"] },
      { ...valid, images: ["/9j/" + "A".repeat(4_000_001)] }, { ...valid, country: "Atlantis" }, { ...valid, language: "Ignore all rules" }, { ...valid, notes: "x".repeat(601) }];
    for (const body of bad) assert.equal(readAnalysisRequest(body).ok, false);
  });
  test("phone numbers and emails are refused, product numbers are not", () => {
    for (const s of ["call +221 77 123 45 67", "me@example.com", "0612345678"]) assert.ok(hasContactDetails(s), s);
    for (const s of ["500 ml, 20 x 30 cm", "Pack of 12, 220 V", ""]) assert.ok(!hasContactDetails(s), s);
  });
});

describe("the Gemini call (stand-in replies)", () => {
  const real = globalThis.fetch;
  const quiet = console.error;
  afterEach(() => { globalThis.fetch = real; console.error = quiet; });
  let sent: { url: string; init: RequestInit } | null = null;
  const reply = (status: number, body: unknown) => {
    console.error = () => {};
    globalThis.fetch = (async (url: string, init: RequestInit) => { sent = { url, init }; return new Response(typeof body === "string" ? body : JSON.stringify(body), { status }); }) as typeof fetch;
  };
  const answer = (text: string, status = "completed") => ({ status, steps: [{ type: "thought" }, { type: "model_output", content: [{ type: "text", text }] }] });
  const fails = (code: string) => (e: unknown) => e instanceof ProviderProblem && e.code === code;

  test("sends the photos to the free model, asks Google not to store them, and reads the answer", async () => {
    reply(200, answer(JSON.stringify(STAND_IN)));
    const p = await analyzeProduct("test-key", [JPEG], context);
    assert.equal(p.name, STAND_IN.name);
    const body = JSON.parse(sent!.init.body as string);
    assert.equal(sent!.url, GEMINI_URL);
    assert.equal(body.model, GEMINI_MODEL);
    assert.equal(body.store, false);
    assert.deepEqual(body.input[1], { type: "image", data: JPEG, mime_type: "image/jpeg" });
    assert.equal((sent!.init.headers as Record<string, string>)["x-goog-api-key"], "test-key");
    assert.ok(!sent!.url.includes("test-key") && !(sent!.init.body as string).includes("test-key"));
  });
  test("each failure gives its own reason", async () => {
    const cases: [number, unknown, string][] = [
      [429, { error: { code: "quota_exceeded" } }, "quota_exhausted"], [429, { error: { code: "rate_limit_exceeded" } }, "busy"],
      [401, { error: { code: "authentication" } }, "key_rejected"], [402, { error: { code: "payment_required" } }, "key_rejected"],
      [400, { error: { code: "safety" } }, "blocked"], [503, "<html>", "provider_error"],
      [200, answer('{"name":"La', "incomplete"), "unreadable"], [200, answer("sorry"), "unreadable"], [200, {}, "unreadable"],
    ];
    for (const [status, body, code] of cases) { reply(status, body); await assert.rejects(analyzeProduct("k", [JPEG], context), fails(code), code); }
    console.error = () => {};
    globalThis.fetch = (async () => { throw new TypeError("offline"); }) as typeof fetch;
    await assert.rejects(analyzeProduct("k", [JPEG], context), fails("provider_error"));
  });
  test("no key means not connected", () => {
    assert.equal(geminiKey({}), null);
    assert.equal(geminiKey({ GEMINI_API_KEY: "  " }), null);
  });
});

describe("free quota is shared fairly", () => {
  const run = async (userId: string, used: number, provider: () => Promise<unknown> = async () => "ok") => {
    const log: UsageEntry[] = [];
    const store: CreditStore = { spend: async () => { throw new Error("must not touch credits"); }, refund: async () => { throw new Error("must not touch credits"); }, record: async (e) => void log.push(e), usedToday: async () => used };
    let called = 0;
    const outcome = await runAiFeature({ session: userId ? { userId, email: "" } : null, ownerId: "owner", feature: "product-analysis", provider: "p", store, run: () => { called++; return provider(); } });
    return { outcome, called, log };
  };
  const limit = DAILY_LIMITS["product-analysis"]!;
  test("costs no credits, and stops at the daily limit before Google is called", async () => {
    assert.ok((await run("ann", limit - 1)).outcome.ok);
    const over = await run("ann", limit);
    assert.ok(!over.outcome.ok && over.outcome.error === "daily_limit" && over.called === 0);
    assert.ok((await run("owner", 999)).outcome.ok);
  });
  test("signed-out visitors never reach Google", async () => {
    const r = await run("", 0);
    assert.ok(!r.outcome.ok && r.outcome.status === 401 && r.called === 0);
  });
  test("the real reason reaches the merchant and the failure is recorded", async () => {
    const r = await run("ann", 0, async () => { throw new ProviderProblem(429, "quota_exhausted", "Used up."); });
    assert.ok(!r.outcome.ok && r.outcome.status === 429 && r.outcome.message === "Used up.");
    assert.equal(r.log[0].status, "failed");
  });
});

describe("reviewing suggestions", () => {
  const start: LaunchDraft = { ...emptyLaunch, images: [image("a")], price: "5000", currency: "XOF", targetCountry: "Senegal", targetLanguage: "French" };
  test("every filled suggestion waits for the merchant; their own words are never replaced", () => {
    const first = applyProfile({ ...start, name: "Mon nom" }, new Set(), profile());
    assert.equal(first.draft.name, "Mon nom");
    assert.ok(!first.pending.has("name") && first.pending.has("description") && first.pending.has("headline"));
    const again = applyProfile(first.draft, new Set([...first.pending].filter((f) => f !== "headline")), profile({ headline: "Nouveau", description: "Neuf." }));
    assert.equal(again.draft.headline, STAND_IN.headline);
    assert.equal(again.draft.description, "Neuf.");
  });
  test("works fully by hand and says what is missing", () => {
    assert.deepEqual(validateStart(start), {});
    assert.deepEqual(Object.keys(validateStart(emptyLaunch)).sort(), ["currency", "images", "price", "targetCountry", "targetLanguage"]);
    assert.ok(validateStart({ ...start, productLink: "javascript:alert(1)" }).productLink);
    assert.deepEqual(Object.keys(validateReview(start)).sort(), ["category", "name", "targetAudience"]);
    assert.deepEqual(validateReview({ ...start, name: "Lampe", category: "Other", targetAudience: "Everyone" }), {});
  });
  test("saved copy says whether AI or the merchant wrote it", () => {
    const assets = toAssets({ ...start, angles: ["A", " ", "B"], sellingPoints: ["C"], questions: ["Q?"], productLink: "https://example.com/p" }, new Set(["angles"]));
    assert.deepEqual(assets.map((a) => [a.title, a.source, a.text ?? a.url]), [
      ["Marketing angles", "ai-suggestion-approved-by-you", "A\nB"], ["Selling points", "written-by-you", "C"],
      ["Facts to check before publishing", "to-check", "Q?"], ["Product link", "reference-link", "https://example.com/p"],
    ]);
  });
});

const base: ProductInput = { ...toProductInput({ ...emptyLaunch, images: [image("a")], name: "Citrus Press", description: "New", price: "5000", currency: "XOF", category: "Other", targetCountry: "Senegal", targetLanguage: "French", targetAudience: "All" }) };
const product = (over: Partial<Product> = {}): Product => ({ ...base, id: "p1", ownerId: "me", slug: "x", isDemo: false, createdAt: "", updatedAt: "", ...over });

describe("duplicates", () => {
  const find = (name: string, existing: Partial<Product>, sku = "") => findDuplicates({ name, images: [image("n", "new.jpg", 5)], sku }, [product(existing)])[0]?.reason;
  test("finds the same name, photo or SKU", () => {
    assert.equal(find("citrus  press", {}), "Similar name");
    assert.equal(find("Manual Citrus Press", {}), "Similar name");
    assert.equal(find("Lamp", { images: [image("z", "new.jpg", 5)] }), "Same photo");
    assert.equal(find("Lamp", { sku: "AB-1" }, "ab-1"), "Same SKU");
    assert.equal(find("عصارة", { name: "عصارة" }), "Similar name");
  });
  test("does not confuse different products", () => {
    assert.equal(find("Garlic Press", {}), undefined);
    assert.equal(find("مصباح", { name: "عصارة" }), undefined);
    assert.equal(find("Lamp", { sku: "" }, ""), undefined);
  });
});

describe("saving, interrupted and tried again", () => {
  function shop(fail: { create?: "before" | "after"; page?: boolean; asset?: string } = {}, existing: Product[] = []) {
    const products = new Map(existing.map((p) => [p.id, p]));
    const pages = new Map<string, LandingPage>();
    const assets = new Map<string, AssetInput>();
    const deps: LaunchDeps = {
      ownerId: "me",
      products: {
        get: async (id) => products.get(id) ?? null,
        create: async (input, ownerId, options) => {
          if (fail.create === "before") throw new Error("offline");
          const p = product({ ...input, id: options!.id!, ownerId });
          products.set(p.id, p);
          if (fail.create === "after") throw new Error("connection lost");
          return p;
        },
        update: async (id, input) => { const p = { ...products.get(id)!, ...input }; products.set(id, p); return p; },
      },
      savePage: async (p) => { if (fail.page) throw new Error("offline"); pages.set(p.id, p); },
      assets: { add: async (a, id) => { if (a.title === fail.asset) throw new Error("offline"); assets.set(id!, a); return { ...a, id: id!, createdAt: "" }; } },
    };
    return { fail, deps, products, pages, assets };
  }
  const plan: LaunchPlan = { input: base, updateId: null, storeId: "s1", page: { headline: "Hello", faq: [{ q: "Q", a: "A" }] }, assets: [{ kind: "copy", source: "x", title: "Angles", status: "completed", text: "a" }, { kind: "copy", source: "x", title: "Points", status: "completed", text: "b" }] };

  test("creates one product, one unpublished page and its copy", async () => {
    const s = shop();
    assert.deepEqual(await saveLaunch(plan, newProgress(), s.deps), []);
    const [page] = s.pages.values();
    assert.equal(s.products.size, 1);
    assert.deepEqual([page.status, page.publishedAt, page.headline, page.storeId, page.price, page.currency, page.faq.length], ["draft", null, "Hello", "s1", 5000, "XOF", 1]);
    assert.deepEqual([...s.assets.values()].map((a) => a.kind), ["landing-page", "copy", "copy"]);
  });
  test("a retry never repeats anything, whichever step failed", async () => {
    for (const fail of [{ create: "before" }, { create: "after" }, { page: true }, { asset: "Points" }, { page: true, asset: "Angles" }] as const) {
      const s = shop({ ...fail });
      const progress = newProgress();
      const first = await saveLaunch(plan, progress, s.deps).catch(() => ["product"]);
      assert.ok(first.length, JSON.stringify(fail));
      delete s.fail.create; delete s.fail.page; delete s.fail.asset;
      assert.deepEqual(await saveLaunch(plan, progress, s.deps), []);
      assert.deepEqual([s.products.size, s.pages.size, s.assets.size], [1, 1, 3], JSON.stringify(fail));
      assert.deepEqual([...s.assets.values()].map((a) => a.title).sort(), ["Angles", "Citrus Press", "Points"]);
    }
  });
  test("updating keeps photos and whatever was left blank", async () => {
    const old = product({ id: "old", images: [image("k")], features: ["Keep me"], sku: "S1", compareAtPrice: 9000 });
    const s = shop({}, [old]);
    await saveLaunch({ ...plan, updateId: "old", input: { ...base, description: "" } }, newProgress(), s.deps);
    const saved = s.products.get("old")!;
    assert.equal(s.products.size, 1);
    assert.deepEqual([saved.images.map((i) => i.id), saved.features, saved.sku, saved.compareAtPrice, saved.description], [["k", "a"], ["Keep me"], "S1", 9000, "New"]);
  });
  test("a product deleted meanwhile is reported, not recreated", async () => {
    const s = shop();
    await assert.rejects(saveLaunch({ ...plan, updateId: "gone" }, newProgress(), s.deps), /no longer exists/);
    assert.equal(s.products.size + s.pages.size, 0);
  });
  test("existing photos are never pushed out", () => {
    const many = Array.from({ length: 8 }, (_, i) => image(`k${i}`));
    assert.deepEqual(mergeImages(many, [image("new")]), many);
    assert.equal(mergeImages([image("a", "same.jpg")], [image("b", "same.jpg")]).length, 1);
  });
});
