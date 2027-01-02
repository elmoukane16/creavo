/**
 * TEST ONLY. Answers calls to Google's Gemini address on this computer, so nothing is sent to Google.
 * Loaded into the server with NODE_OPTIONS=--import. Every value says it is a stand-in, so it cannot pass for real AI.
 * Words in the merchant's notes choose the outcome: QUOTA, BUSY, BLOCKED, BROKEN.
 */
import { readFileSync } from "node:fs";

const GEMINI = "https://generativelanguage.googleapis.com/";
const real = globalThis.fetch;
const profile = {
  name: "TEST STAND-IN Citrus Press", description: "TEST STAND-IN text, not real AI. A compact press for the kitchen. It comes with a two year warranty.",
  category: "Home & Kitchen", features: ["Folding handle", "Stainless steel body"], benefits: ["Fresh juice at home", "Easy to store"],
  problems: ["Squeezing by hand is tiring"], audience: "Families who like fresh juice", angles: ["Breakfast together", "Small kitchen, big help"],
  sellingPoints: ["Simple to use"], headline: "TEST STAND-IN Fresh juice every morning",
  faq: [{ q: "Is it easy to store?", a: "Yes, it is compact." }], questions: ["What is in the box?"],
};
/** A page of texts for the product it was given. "PANNE" in the name breaks the service, "LIMITE" says the day's quota is used. */
function landing(prompt) {
  const facts = JSON.parse(prompt.split("PRODUCT DATA (JSON)\n")[1]);
  if (facts.name.includes("PANNE")) return { status: 503, body: {} };
  if (facts.name.includes("LIMITE")) return { status: 429, body: { error: { code: "quota_exceeded", message: "stand-in" } } };
  const v = (hook, problem1, change1) => ({ hook, reply: `Alors regardez bien : ${facts.name}.` /* unnatural on purpose: must be rewritten */, problem1, change1, problem2: "Dix minutes perdues chaque matin", change2: "Là, un geste et c’est fait", use: facts.description ? "Vous l’ouvrez, vous l’utilisez, c’est tout." : "" });
  return { status: 200, answer: { versions: [v("Encore cinq pots ouverts dans le tiroir ?", "Le tiroir déborde de pots", "Un seul, toujours au même endroit"), v("Le matin, vous courez déjà ?", "Trop de produits sur l’étagère", "Celui-ci suffit, et l’étagère respire")],
    points: [{ title: "Le bouchon", text: "Il se dévisse d’une main", x: 50, y: 20 }, { title: "L’étiquette", text: "Vous lisez tout d’un coup d’œil", x: 48, y: 60 }, { title: "Garanti 2 ans", text: "inventé, doit disparaître", x: 50, y: 80 }],
    questions: [{ q: "Il contient combien ?", a: "Il contient 75 ml." }, { q: "Je choisis comment ?", a: facts.variants.length ? "Vous choisissez sur la page, avant de commander." : "" }], ask: ["Combien de temps dure un flacon ?"], searches: ["cluttered bathroom shelf", "alarm clock morning"], description: facts.description ? "" : `${facts.name}, à découvrir en photo.` } };
}
/** Photo libraries, with STORAVID's own drawings as files. One result is unfit on purpose. */
function library(url) {
  const at = (n) => ["shelf", "clock", "dishes", "cables", "bag", "stain"][n % 6];
  if (url.hostname === "api.pexels.com") { const q = url.searchParams.get("query"), page = Number(url.searchParams.get("page")); if (q.includes("alarm")) return Response.json({ photos: [] });
    return Response.json({ photos: [["Bottles on a shelf"], ["Hospital bed with blood"], ["Clock on a table"], ["Stack of plates"], ["Woman portrait"]].map(([alt], i) => ({ id: page * 100 + i, alt, url: `https://www.pexels.com/photo/${page * 100 + i}/`, photographer: `Auteur Exemple ${i + 1}`, src: { medium: `https://images.pexels.com/${at(i + page - 1)}.webp`, large: `https://images.pexels.com/${at(i + page - 1)}.webp` } })) }); }
  if (url.hostname === "pixabay.com" && url.pathname === "/api/") return Response.json({ hits: [1, 5, 3].map((i) => ({ id: i, tags: "clock, morning", user: `Exemple${i}`, pageURL: `https://pixabay.com/photos/${i}/`, webformatURL: `https://pixabay.com/get/${at(i)}.webp`, largeImageURL: `https://pixabay.com/get/${at(i)}.webp` })) });
  if (["images.pexels.com", "pixabay.com"].includes(url.hostname)) return new Response(readFileSync(new URL(`../../public/themes/library/${url.pathname.split("/").pop()}`, import.meta.url)), { headers: { "Content-Type": "image/webp" } });
  return null;
}
globalThis.fetch = async (input, init) => {
  const url = String(input instanceof Request ? input.url : input);
  if (/^https:\/\/(api\.pexels|images\.pexels|pixabay)\.com\//.test(url)) { console.log(`[photo stand-in] ${new URL(url).hostname}${new URL(url).pathname}`); const found = library(new URL(url)); if (found) return found; }
  if (!url.startsWith(GEMINI)) return real(input, init);
  const body = JSON.parse(init.body);
  if (body.input[0].text.includes("PRODUCT DATA (JSON)")) {
    const made = landing(body.input[0].text);
    console.log(`[gemini stand-in] landing page, ${body.input.length - 1} photo(s), store=${body.store}`);
    return new Response(JSON.stringify(made.answer ? { status: "completed", steps: [{ type: "model_output", content: [{ type: "text", text: JSON.stringify(made.answer) }] }] } : made.body), { status: made.status, headers: { "Content-Type": "application/json" } });
  }
  const notes = body.input[0].text.split("Merchant's facts:")[1] ?? "";
  const reply = (status, value) => new Response(JSON.stringify(value), { status, headers: { "Content-Type": "application/json" } });
  console.log(`[gemini stand-in] ${body.model}, ${body.input.length - 1} photo(s), store=${body.store}`);
  if (notes.includes("QUOTA")) return reply(429, { error: { code: "quota_exceeded", message: "stand-in" } });
  if (notes.includes("BUSY")) return reply(429, { error: { code: "rate_limit_exceeded", message: "stand-in" } });
  if (notes.includes("BLOCKED")) return reply(400, { error: { code: "safety", message: "stand-in" } });
  const text = notes.includes("BROKEN") ? '{"name":' : JSON.stringify(profile);
  return reply(200, { status: "completed", steps: [{ type: "model_output", content: [{ type: "text", text }] }] });
};
