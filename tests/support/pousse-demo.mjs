/**
 * TEST ONLY. Fills the local stand-in with a Pousse shop, as its merchant would set it up: node tests/support/pousse-demo.mjs <folder from scripts/theme-art.mjs>
 * It signs in like a merchant and uses the same tables and checks as the site. It refuses any address that is not this computer.
 */
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";

const url = process.env.DB ?? "http://127.0.0.1:54399";
if (new URL(url).hostname !== "127.0.0.1") throw new Error("Only for the local stand-in.");
const db = createClient(url, "local-anon-key", { auth: { persistSession: false } });
const must = ({ data, error }) => { if (error) throw new Error(JSON.stringify(error)); return data; };
const { user } = must(await db.auth.signInWithPassword({ email: "owner@test.local", password: "local-test-only" }));
const id = (n) => `10000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const [STORE, SERUM, GEL, SUN, CREAM, MILK, PAGE, OLD] = [1, 2, 3, 4, 5, 6, 7, 8].map(id);
const art = process.argv[2];

must(await db.from("stores").upsert({ id: STORE, name: "Pousse", currency: "XOF", country: "Côte d'Ivoire", status: "active" }));
const media = new Map();
async function product(pid, name, slug, category, price, files, more) {
  const images = [];
  const copies = [];
  for (const [n, file] of files.entries()) {
    const body = readFileSync(`${art}/${file}.webp`), path = `${user.id}/${pid}/${n}.webp`;
    must(await db.storage.from("product-images").upload(path, body, { contentType: "image/webp", upsert: true }));
    images.push({ id: `p${n}`, name: file, size: body.length, type: "image/webp", path });
    const copy = { id: `p${n}` };
    for (const [k, side] of [["s", 480], ["l", 1080]]) { copy[k] = `${user.id}/${STORE}/${pid}/p${n}-${k}.webp`; must(await db.storage.from("store-media").upload(copy[k], await sharp(body).resize(side).webp({ quality: 80 }).toBuffer(), { contentType: "image/webp", upsert: true })); }
    // The same reading of the edge as in the merchant's browser.
    const { readEdge } = await import("../../src/lib/shop/edge.ts");
    Object.assign(copy, readEdge(new Uint8ClampedArray(await sharp(body).resize(64, 64, { fit: "fill" }).ensureAlpha().raw().toBuffer()), 64, 64));
    copies.push(copy);
  }
  must(await db.from("products").upsert({ id: pid, name, slug, category, price, images, currency: "XOF", status: "active", target_country: "Côte d'Ivoire", target_language: "French", target_audience: "", marketing_tone: "Friendly", ...more }));
  media.set(pid, copies);
}
await product(SERUM, "Sérum hydratant", "serum-hydratant", "Beauty & Personal Care", 12000, ["serum-1", "serum-2", "serum-3", "serum-4", "serum-5"], { description: "Texture légère, pour le visage et le cou.", benefits: ["Pénètre vite : aucun film gras sur la peau", "Pour tous les jours : visage et cou, matin et soir", "Flacon compte-gouttes : vous dosez sans gaspiller"], features: [], option_labels: { size: "Contenance", model: "Type de peau", one: "flacon", many: "flacons" } });
await product(GEL, "Gel visage", "gel-visage", "Beauty & Personal Care", 8500, ["gel"], { description: "Nettoie en douceur." });
await product(SUN, "Crème solaire", "creme-solaire", "Health & Wellness", 8000, ["solaire"], { description: "À remettre toutes les deux heures au soleil." });
await product(CREAM, "Crème riche", "creme-riche", "Health & Wellness", 9500, ["creme"], { description: "Pour les peaux sèches." });
await product(MILK, "Lait corps", "lait-corps", "Beauty & Personal Care", 7500, ["lait"], { description: "Hydrate tout le corps." });
let v = 20;
const sizes = { "30 ml": [0, 12, "p0"], "50 ml": [1, 8, "p1"], "100 ml": [2, 0, "p2"] };
const rules = {};
for (const [size, [, stock, image_id]] of Object.entries(sizes)) for (const model of ["Sèche", "Mixte", "Sensible"]) {
  const vid = id(v++);
  must(await db.from("product_variants").upsert({ id: vid, product_id: SERUM, size, model, color: "", stock, image_id, position: v }));
  if (size === "50 ml") rules[vid] = { mode: "manual", price: 17000 };
  if (size === "100 ml") rules[vid] = { mode: "percent", percent: 100 };
}
for (const model of ["Visage", "Corps"]) must(await db.from("product_variants").upsert({ id: id(v++), product_id: SUN, size: "", model, color: "", position: v }));
const front = { store_id: STORE, slug: "pousse", theme: "pousse", tagline: "Une peau fraîche, simplement", phone: "+225 07 00 00 00 00", whatsapp: "+225 07 00 00 00 00", delivery_note: "On vous donne le jour exact pendant l’appel de confirmation.", returns_note: "Vous pouvez refuser le colis à la livraison si le produit est abîmé.", delivery_fee: 0,
  slides: [{ id: "a", title: "Une peau fraîche, simplement", text: "", button: "Voir les soins", link: "products", phone: "", desktop: "" }, { id: "b", title: "Le sérum du matin", text: "Texture légère, sans coller", button: "Découvrir", link: "products/serum-hydratant", phone: "", desktop: "" }] };
must(await db.from("storefronts").upsert(front, { onConflict: "store_id" }));
const pricing = { [SERUM]: { rounding: 100, cost: 3500, other: 6500, variants: rules, quantity: { on: true, tiers: [{ quantity: 2, mode: "manual", price: 21000 }, { quantity: 3, mode: "percent", percent: 15 }] }, addon: { on: true, product: GEL, mode: "manual", price: 6500 }, after: { on: true, product: SUN, mode: "percent", percent: 25 }, also: { on: true, products: [CREAM, MILK] } } };
for (const [n, pid] of [SERUM, GEL, CREAM, SUN, MILK].entries()) must(await db.from("store_products").upsert({ store_id: STORE, product_id: pid, position: n, media: media.get(pid), pricing: pricing[pid] ?? {}, featured: n < 2 }, { onConflict: "store_id,product_id" }));
must(await db.from("storefronts").upsert({ ...front, status: "published" }, { onConflict: "store_id" }));
const item = (title, text, more = {}) => ({ title, text, ...more });
// Three more products for the landing generator: one photo and no description, and two that make the simulated AI fail.
const extra = [[40, "Crème de nuit", "creme", ""], [41, "Lait PANNE", "lait", "Hydrate tout le corps."], [42, "Gel LIMITE", "gel", "Nettoie en douceur."]];
for (const [n, name, file, description] of extra) { await product(id(n), name, `essai-${n}`, "Beauty & Personal Care", 9000, [file], { description }); must(await db.from("store_products").upsert({ store_id: STORE, product_id: id(n), position: n, visible: false, media: media.get(id(n)) }, { onConflict: "store_id,product_id" })); }
// The colours and the cut-out are made as in the merchant's browser.
const { detectColor, paletteOf } = await import("../../src/lib/landing/palette.ts");
const { cutOut } = await import("../../src/lib/landing/cutout.ts");
const small = await sharp(`${art}/serum-5.webp`).resize(110, 110).ensureAlpha().raw().toBuffer();
const found = detectColor(new Uint8ClampedArray(small), 110, 110);
const cutouts = {};
for (const [id, file] of [["p4", "serum-5"]]) {
  const { data, info } = await sharp(`${art}/${file}.webp`).resize(1000, 1000).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const px = new Uint8ClampedArray(data);
  const shape = cutOut(px, info.width, info.height);
  if (!shape) continue;
  cutouts[id] = { ...shape, path: `${user.id}/landing/${PAGE}/cut-${id}.webp` };
  must(await db.storage.from("store-media").upload(cutouts[id].path, await sharp(Buffer.from(px), { raw: { width: info.width, height: info.height, channels: 4 } }).webp({ quality: 86 }).toBuffer(), { contentType: "image/webp", upsert: true }));
}
console.log("colour found:", JSON.stringify(found), "cut out:", Object.keys(cutouts).join());
must(await db.from("landing_pages").upsert({ id: PAGE, product_id: SERUM, store_id: STORE, slug: "serum-routine", title: "Sérum hydratant", price: 12000, currency: "XOF", status: "published", template: "routine", style: "pousse",
  palette: { source: "auto", color: found.color, mood: "soft", tokens: paletteOf(found.color, "soft") }, cutouts, blocks: [
  { id: "h", type: "hero", title: "Votre crème colle dès qu’il fait chaud ?", text: "Alors regardez bien ce petit flacon.", photo: "p4" },
  { id: "c", type: "compare", title: "Votre crème, elle est où en ce moment ?", text: "Au fond du tiroir, je parie.", items: [item("", "Cinq pots ouverts, aucun fini", { photo: "lib:shelf" }), item("", "Là, un seul flacon, matin et soir", { photo: "p0" }), item("", "Dix minutes chaque matin", { photo: "lib:clock" }), item("", "Trois gouttes, et c’est absorbé", { photo: "p1" })] },
  { id: "s", type: "show", text: "Trois gouttes, vous massez, c’est tout.", photo: "p4", items: [item("Pressez là", "Trois gouttes suffisent", { x: 50, y: 12 }), item("30 ml", "Tient dans la main", { x: 63, y: 73 }), item("Verre teinté", "Il protège le sérum", { x: 42, y: 46 })] },
  { id: "r", type: "reviews" }, { id: "o", type: "offers" }, { id: "f", type: "form" },
  { id: "m", type: "more", items: [item("Taille et entretien", "Flacon de 30 ml ou 50 ml. À garder à l’abri du soleil."), item("Ce qu’il y a dans le colis", "Le flacon avec son compte-gouttes, et la notice."), item("Ça va aux peaux sensibles ?", "Il existe une version pour peau sensible : choisissez-la dans « Type de peau ».")] }] }));
must(await db.from("storefronts").update({ guarantee: { cod: true, open: true, damaged: true } }).eq("store_id", STORE));
must(await db.from("landing_pages").upsert({ id: OLD, product_id: GEL, store_id: STORE, slug: "gel-ancienne", title: "Gel visage", price: 7900, currency: "XOF", status: "published" }));
console.log("ready: /s/pousse  /p/serum-routine  /p/gel-ancienne");
