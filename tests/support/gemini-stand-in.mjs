/**
 * TEST ONLY. Answers calls to Google's Gemini address on this computer, so nothing is sent to Google.
 * Loaded into the server with NODE_OPTIONS=--import. Every value says it is a stand-in, so it cannot pass for real AI.
 * Words in the merchant's notes choose the outcome: QUOTA, BUSY, BLOCKED, BROKEN.
 */
const GEMINI = "https://generativelanguage.googleapis.com/";
const real = globalThis.fetch;
const profile = {
  name: "TEST STAND-IN Citrus Press", description: "TEST STAND-IN text, not real AI. A compact press for the kitchen. It comes with a two year warranty.",
  category: "Home & Kitchen", features: ["Folding handle", "Stainless steel body"], benefits: ["Fresh juice at home", "Easy to store"],
  problems: ["Squeezing by hand is tiring"], audience: "Families who like fresh juice", angles: ["Breakfast together", "Small kitchen, big help"],
  sellingPoints: ["Simple to use"], headline: "TEST STAND-IN Fresh juice every morning",
  faq: [{ q: "Is it easy to store?", a: "Yes, it is compact." }], questions: ["What is in the box?"],
};
globalThis.fetch = async (input, init) => {
  const url = String(input instanceof Request ? input.url : input);
  if (!url.startsWith(GEMINI)) return real(input, init);
  const body = JSON.parse(init.body);
  const notes = body.input[0].text.split("Merchant's facts:")[1] ?? "";
  const reply = (status, value) => new Response(JSON.stringify(value), { status, headers: { "Content-Type": "application/json" } });
  console.log(`[gemini stand-in] ${body.model}, ${body.input.length - 1} photo(s), store=${body.store}`);
  if (notes.includes("QUOTA")) return reply(429, { error: { code: "quota_exceeded", message: "stand-in" } });
  if (notes.includes("BUSY")) return reply(429, { error: { code: "rate_limit_exceeded", message: "stand-in" } });
  if (notes.includes("BLOCKED")) return reply(400, { error: { code: "safety", message: "stand-in" } });
  const text = notes.includes("BROKEN") ? '{"name":' : JSON.stringify(profile);
  return reply(200, { status: "completed", steps: [{ type: "model_output", content: [{ type: "text", text }] }] });
};
