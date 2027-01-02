/** Every merchant screen in English and French. Reads the code itself, so a new text without French fails here. */
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { test } from "node:test";
import { fr } from "../src/lib/i18n/fr.ts";
import { translate } from "../src/lib/i18n/translate.ts";
import { orderItems } from "../src/lib/i18n/order-items.ts";
import type { Translate } from "../src/lib/i18n/use-t.tsx";
import { CURRENCIES, countryNames, currencyLabel } from "../src/lib/currency.ts";
import { categories, languages, tones } from "../src/lib/products/options.ts";

const need = createRequire(import.meta.url);
const { parse } = need("next/dist/compiled/babel/parser.js");
const walker = need("next/dist/compiled/babel/traverse.js");
const traverse = walker.default ?? walker;
type P = any; // eslint-disable-line @typescript-eslint/no-explicit-any

const files = readdirSync("src", { recursive: true, withFileTypes: true }).filter((f) => f.isFile() && /\.tsx?$/.test(f.name)).map((f) => `${f.parentPath}/${f.name}`.replace(/\\/g, "/"));
/** Buyer pages and the CRM have their own bilingual texts (shop/labels, storefront/labels, crm/labels). */
const OWN = /^src\/(components\/(shop|storefront|crm|themes)\/|app\/(s|p)\/|app\/\(dashboard\)\/customers\/|app\/(opengraph-image|icon|apple-icon|manifest|layout)|lib\/(i18n|crm|landing\/words|shop\/labels|storefront\/labels))/;
/** Their labels are product and shop names, or translated where the list is made. */
const DATA = /analytics-view|global-search/;
const words = (s: string) => /[A-Za-z]{2}/.test(s);
const used = new Map<string, string>();
const raw: string[] = [];
const messages = new Map<string, string>();
const labels = new Map<string, string>();

for (const file of files.filter((f) => !OWN.test(f))) {
  const at = (n: P) => `${file}:${n.loc.start.line}`;
  traverse(parse(readFileSync(file, "utf8"), { sourceType: "module", plugins: ["jsx", "typescript"] }), {
    CallExpression({ node }: P) { if (node.callee.name === "tr" && node.arguments[0]?.type === "StringLiteral") used.set(node.arguments[0].value, at(node)); },
    JSXElement({ node }: P) {
      const only = node.children[0]?.expression;
      if (node.openingElement.name.name === "T" && only?.type === "StringLiteral") used.set(only.value, at(node));
    },
    JSXText({ node, parent }: P) { if (words(node.value) && parent.openingElement?.name.name !== "code" && !/^\s*STORAVID\s*$/.test(node.value) && !["English", "Français"].includes(node.value.trim())) raw.push(`${at(node)} ${node.value.trim()}`); },
    // A kept word drawn as it is, such as {tool.label} or {CONSENT_LABEL}, or written as the fallback.
    JSXExpressionContainer({ node, parent }: P) {
      if (parent.type !== "JSXElement" && parent.type !== "JSXFragment") return;
      const look = (n: P): void => {
        if (n.type === "ConditionalExpression") { look(n.consequent); look(n.alternate); }
        else if (n.type === "LogicalExpression") { if (n.operator !== "&&") look(n.left); look(n.right); }
        else if (n.type === "StringLiteral" ? words(n.value) && parent.openingElement?.name.name !== "T"
          : n.type === "Identifier" ? /^[A-Z]{3}[A-Z_]*$/.test(n.name) && !n.name.startsWith("MAX_")
          : /^(Optional)?MemberExpression$/.test(n.type) && ["label", "plural", "output", "group"].includes(n.property.name) && !DATA.test(file)) raw.push(`${at(n)} ${n.value ?? n.name ?? n.property.name}`);
      };
      look(node.expression);
    },
    JSXAttribute({ node }: P) {
      // Parts that do not translate for themselves must be given a translated text.
      if (["aria-label", "alt"].includes(node.name.name) && node.value?.type === "StringLiteral" && words(node.value.value) && node.value.value !== "STORAVID") raw.push(`${at(node)} ${node.value.value}`);
    },
    // Words kept in lists and drawn later, such as menu names and choices.
    ObjectProperty({ node }: P) { if (["label", "plural", "description", "hint", "toolLabel", "question", "low", "high", "look"].includes(node.key.name) && node.value.type === "StringLiteral" && /[a-z]{2}/.test(node.value.value) && !/^src\/(app\/api|lib\/server|lib\/launch\/profile)/.test(file) /* profile.ts instructs the AI */) labels.set(node.value.value, at(node)); },
    NewExpression({ node }: P) { if (node.callee.name === "Error" && node.arguments[0]?.type === "StringLiteral" && /^src\/lib\/(?!server|supabase|ugc\/provider)/.test(file) && / /.test(node.arguments[0].value)) messages.set(node.arguments[0].value, at(node)); },
  });
}

test("no text is written straight onto a merchant screen", () => assert.deepEqual(raw, []));
test("every text has French", () => assert.deepEqual([...used].filter(([k]) => !Object.hasOwn(fr, k)), []));
test("every label kept in a list has French", () => assert.deepEqual([...labels].filter(([k]) => !Object.hasOwn(fr, k)), []));
test("every error message has French", () => assert.deepEqual([...messages].filter(([k]) => translate("fr", k) === k), []));
test("the scan really read the screens", () => assert.ok(used.size > 700 && messages.size > 60, `${used.size} ${messages.size}`));

test("French keeps every filled-in word, and is not left empty", () => {
  const names = (t: string) => [...new Set(t.match(/\{\w+\}/g))].sort();
  for (const [en, french] of Object.entries(fr)) { assert.deepEqual(names(french), names(en), en); assert.ok(french.trim(), en); }
});

test("countries, categories, languages, tones and currencies", () => {
  const same = new Set(["Canada", "France", "Mali", "Gabon", "Congo", "Burkina Faso", "Togo", "Niger", "Nigeria", "Zimbabwe", "Premium", "Urgent"]);
  for (const word of [...countryNames, ...categories, ...languages, ...tones]) assert.ok(same.has(word) || translate("fr", word) !== word, word);
  for (const code of Object.keys(CURRENCIES)) assert.ok(Object.keys(fr).some((k) => currencyLabel(code).includes(k.replace(/^\{code\} — /, "").replace(/ \(\{symbol\}\)$/, ""))), code);
  assert.equal(translate("fr", currencyLabel("XOF")), "XOF — Franc CFA d’Afrique de l’Ouest");
});

test("values go in untouched, and English stays as written", () => {
  assert.equal(translate("fr", "{n} products", { n: 3 }), "3 produits");
  assert.equal(translate("en", "{n} products", { n: 3 }), "3 products");
  assert.equal(translate("fr", "“{name}” is in your product library.", { name: "Orders {x}" }), "«\u00a0Orders {x}\u00a0» est dans votre catalogue.");
  assert.equal(translate("en", "anything"), "anything");
  assert.equal(translate("fr", "Lampe de Fatou"), "Lampe de Fatou");
});

test("messages made in the code are recognised, with their country in French", () => {
  assert.equal(translate("fr", "photo.png: the file is empty."), "photo.png\u00a0: le fichier est vide.");
  assert.equal(translate("fr", "The official currency of Chad."), "La devise officielle\u00a0: Tchad.");
  assert.equal(translate("fr", "a: images can be up to 8 MB."), "a\u00a0: les images peuvent faire jusqu’à 8 Mo.");
});

test("orders: the closed tab, and the database's words for several products", () => {
  assert.equal(translate("fr", "Closed"), "Terminées");
  const tr = ((text: string) => translate("fr", text)) as Translate;
  assert.equal(orderItems(tr, "Lampe + 2 more"), "Lampe + 2 de plus");
  assert.equal(orderItems(tr, "Video"), "Video");
});

test("no whole sentence on an open merchant screen is left without French", () => {
  const closed = /\/(shop|storefront|crm|ugc|video|studio|launch|owner|billing)\//;
  const missing = files.filter((f) => /^src\/(app\/\(dashboard\)|components)\//.test(f) && !closed.test(f)).flatMap((f) =>
    [...readFileSync(f, "utf8").matchAll(/"([A-Z][^"\n{}<>=]{2,140}[.!?…])"/g)].map((m) => m[1]).filter((text) => text !== "YouCan, Shopify…" && translate("fr", text) === text).map((text) => `${f}: ${text}`));
  assert.deepEqual(missing, []);
});
