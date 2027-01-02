/**
 * TEST ONLY. Two more shops in the local stand-in, Pêche and Bazar, with their landing pages: node tests/support/themes-demo.mjs <folder from scripts/theme-art.mjs>
 * It signs in like a merchant and uses the same tables and checks as the site. It refuses any address that is not this computer.
 */
import { existsSync, readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";
import { blocksFor, choiceOf } from "../../src/lib/landing/blocks.ts";
import { cutOut } from "../../src/lib/landing/cutout.ts";
import { detectColor, paletteOf } from "../../src/lib/landing/palette.ts";
import { dotOf } from "../../src/lib/shop/choices.ts";
import { readEdge } from "../../src/lib/shop/edge.ts";

const url = process.env.DB ?? "http://127.0.0.1:54399", art = process.argv[2];
if (new URL(url).hostname !== "127.0.0.1") throw new Error("Only for the local stand-in.");
const db = createClient(url, "local-anon-key", { auth: { persistSession: false } });
const must = ({ data, error }) => { if (error) throw new Error(JSON.stringify(error)); return data; };
const { user } = must(await db.auth.signInWithPassword({ email: "owner@test.local", password: "local-test-only" }));
const id = (n) => `20000000-0000-4000-8000-${String(n).padStart(12, "0")}`, item = (title, text = "", more = {}) => ({ title, text, ...more });
const pixels = async (file, side) => { const { data, info } = await sharp(`${art}/${file}.webp`).resize(side, side).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); return { px: new Uint8ClampedArray(data), info }; };

let serial = 100;
/** One product with its photos, variants, and its place in the shop. */
async function product({ store, currency, country }, n, name, category, price, files, more = {}, variants = [], pricing = {}) {
  const pid = id(n), images = [], media = [];
  for (const [i, file] of files.entries()) {
    const body = readFileSync(`${art}/${file}.webp`), path = `${user.id}/${pid}/${i}.webp`, copy = { id: `p${i}` };
    must(await db.storage.from("product-images").upload(path, body, { contentType: "image/webp", upsert: true }));
    images.push({ id: `p${i}`, name: file, size: body.length, type: "image/webp", path });
    for (const [k, side] of [["s", 480], ["l", 1080]]) { copy[k] = `${user.id}/${store}/${pid}/p${i}-${k}.webp`; must(await db.storage.from("store-media").upload(copy[k], await sharp(body).resize(side).webp({ quality: 80 }).toBuffer(), { contentType: "image/webp", upsert: true })); }
    Object.assign(copy, readEdge((await pixels(file, 64)).px, 64, 64));
    media.push(copy);
  }
  const row = { id: pid, name, slug: name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-"), category, price, images, currency, status: "active", description: "", benefits: [], features: [], target_country: country, target_language: "French", target_audience: "", marketing_tone: "Friendly", ...more };
  must(await db.from("products").upsert(row));
  for (const v of variants) must(await db.from("product_variants").upsert({ id: id(serial++), product_id: pid, color: "", size: "", model: "", position: serial, ...v }));
  must(await db.from("store_products").upsert({ store_id: store, product_id: pid, position: n, media, pricing, featured: false }, { onConflict: "store_id,product_id" }));
  return { ...row, files, variants };
}
/** A page made the way the generator makes it: colours and cut-outs from the photos, then the merchant's own words. */
async function landing({ store, currency }, n, p, model, style, slug, words, cuts, video) {
  const page = id(n), cutouts = {}, choice = model === "choix" ? choiceOf(p.variants.map((v) => ({ color: "", size: "", model: "", ...v }))) : null;
  for (const i of cuts) {
    const { px, info } = await pixels(p.files[i], 1000), shape = cutOut(px, info.width, info.height);
    console.log(`${p.files[i]}: ${shape ? "cut out" : "kept whole, in a frame"}`);
    if (!shape) continue;
    cutouts[`p${i}`] = { ...shape, path: `${user.id}/landing/${page}/cut-p${i}.webp` };
    must(await db.storage.from("store-media").upload(cutouts[`p${i}`].path, await sharp(Buffer.from(px), { raw: { width: info.width, height: info.height, channels: 4 } }).webp({ quality: 86 }).toBuffer(), { contentType: "image/webp", upsert: true }));
  }
  const { px } = await pixels(p.files[cuts[0] ?? 0], 110), found = detectColor(px, 110, 110), byColor = choice?.axis === "color" ? Object.fromEntries(choice.values.map((c) => [c, paletteOf(dotOf(c), "soft")])) : undefined;
  console.log(`${slug}: ${found.kind} ${found.color}`);
  let clip = {};
  if (video && existsSync(`${art}/${video}`)) { const path = `${user.id}/landing/${page}/demo.mp4`; must(await db.storage.from("store-videos").upload(path, readFileSync(`${art}/${video}`), { contentType: "video/mp4", upsert: true })); clip = { video: path, seconds: 11, photo: p.images ? "p0" : undefined }; }
  const blocks = blocksFor(model, { ...p, images: p.images }, "fr", {}, choice?.values).map((b) => ({ ...b, ...words[b.type], ...(b.type === "show" && clip.video && clip) }));
  must(await db.from("landing_pages").upsert({ id: page, product_id: p.id, store_id: store, slug, title: p.name, price: p.price, currency, status: "published", template: model, style, palette: { source: "auto", color: found.color, mood: "soft", tokens: paletteOf(found.color, "soft"), ...(byColor && { byColor }) }, cutouts, blocks }));
}
async function shop(n, name, theme, currency, country, phone, front) {
  const store = id(n);
  must(await db.from("stores").upsert({ id: store, name, currency, country, status: "active" }));
  return { store, currency, country, open: async () => { const row = { store_id: store, slug: theme, theme, phone, whatsapp: phone, delivery_note: "On vous donne le jour exact pendant l’appel de confirmation.", returns_note: "Vous pouvez refuser le colis à la livraison si le produit est abîmé.", delivery_fee: 0, guarantee: { cod: true, open: true, damaged: true }, ...front }; must(await db.from("storefronts").upsert(row, { onConflict: "store_id" })); must(await db.from("storefronts").upsert({ ...row, status: "published" }, { onConflict: "store_id" })); } };
}
const offer = (cost, other, ...t) => ({ rounding: 0, cost, other, quantity: { on: true, tiers: t.map(([quantity, price]) => ({ quantity, mode: "manual", price })) } });

// Pêche: make-up. The lipstick has three shades, each with its photo, and a finish that is sold out.
const peche = await shop(1, "Pêche", "peche", "MAD", "Morocco", "+212 600 000 000", { tagline: "La douceur au quotidien", slides: [{ id: "a", title: "La douceur au quotidien", text: "", button: "Découvrir", link: "products", phone: "", desktop: "" }, { id: "b", title: "Trois teintes pour tous les jours", text: "", button: "Choisir ma teinte", link: "products/rouge-a-levres", phone: "", desktop: "" }] });
const shades = ["Rose", "Rouge", "Terre"].flatMap((color, i) => ["Mat", "Satiné", "Brillant"].map((model) => ({ color, model, image_id: `p${i + 1}`, stock: model === "Brillant" ? 0 : 20 })));
await db.from("storefronts").upsert({ store_id: peche.store, slug: "peche", theme: "peche" }, { onConflict: "store_id" });
const lips = await product(peche, 11, "Rouge à lèvres", "Beauty & Personal Care", 99, ["levres-trois", "levres-rose", "levres-rouge", "levres-terre"], { description: "Étui aimanté, trois teintes au choix.", option_labels: { color: "Teinte", model: "Fini", one: "rouge", many: "rouges" } }, shades, { ...offer(28, 35, [2, 179], [3, 249]), addon: { on: true, product: id(13), mode: "manual", price: 119 }, after: { on: true, product: id(14), mode: "percent", percent: 20 } });
await product(peche, 12, "Parfum Rose", "Fashion & Accessories", 299, ["parfum"], { description: "Flacon de 50 ml." });
await product(peche, 13, "Huile visage", "Health & Wellness", 149, ["huile"], { description: "Flacon de 30 ml." });
await product(peche, 14, "Crème de nuit", "Health & Wellness", 129, ["nuit"], { description: "Pot de 50 ml." });
await peche.open();
await landing(peche, 15, lips, "choix", "peche", "rouge-choix", {
  hero: { title: "Vous hésitez toujours entre deux rouges ?", text: "Alors regardez bien ces trois teintes.", button: "Je choisis", photo: "p0" },
  choice: { items: [item("Rose", "Pour tous les jours, même au bureau"), item("Rouge", "Celui des photos et des fêtes"), item("Terre", "Discret, proche d’un brun chaud")], button: "Oui, je veux celui-là" },
  compare: { title: "Et votre rouge, il est où ?", text: "Au fond du sac, sans son bouchon.", items: [item("", "Cinq tubes ouverts, aucun fini", { photo: "lib:shelf" }), item("", "Là, une teinte, la vôtre", { photo: "p1" }), item("", "Le bouchon s’ouvre, le sac est taché", { photo: "lib:bag" }), item("", "L’étui est aimanté, il reste fermé", { photo: "p2" })] },
  more: { items: [item("Taille et entretien", "À garder à l’abri de la chaleur."), item("Ce qu’il y a dans le colis", "Le rouge à lèvres, dans son étui."), item("Je peux prendre deux teintes ?", "Oui : choisissez 2 rouges, puis « Choisir chaque pièce ».")] },
}, [0, 1, 2, 3]);

// Bazar: a bit of everything. A blender shown working, an orange product and a white one.
const bazar = await shop(2, "Bazar", "bazar", "XAF", "Cameroon", "+237 6 00 00 00 00", { delivery_fee: 1000, tagline: "Tout ce qu’il faut, livré chez vous", slides: [{ id: "a", title: "Tout ce qu’il faut, livré chez vous", text: "", button: "Voir les produits", link: "products", phone: "", desktop: "" }, { id: "b", title: "Un jus frais, où vous voulez", text: "", button: "Voir le mixeur", link: "products/mixeur-portable", phone: "", desktop: "" }] });
await db.from("storefronts").upsert({ store_id: bazar.store, slug: "bazar", theme: "bazar" }, { onConflict: "store_id" });
const three = ["Bleu nuit", "Jaune", "Corail"];
await product(bazar, 21, "Casque audio", "Electronics", 20000, ["casque-bleu", "casque-jaune", "casque-corail"], { description: "Sans fil, léger, avec micro intégré.", option_labels: { one: "casque", many: "casques" } }, three.flatMap((color, i) => ["Standard", "Enfant"].map((size) => ({ color, size, image_id: `p${i}`, stock: 9 }))), offer(7000, 5000, [2, 36000], [3, 51000]));
const mixer = await product(bazar, 22, "Mixeur portable", "Home & Kitchen", 14000, ["mixeur-jaune", "mixeur-bleu", "mixeur-corail", "mixeur-jaune-seul", "mixeur-trois"], { description: "380 ml, lames en inox. Se recharge avec un câble USB.", option_labels: { one: "mixeur", many: "mixeurs" } }, ["Jaune", "Bleu nuit", "Corail"].map((color, i) => ({ color, image_id: `p${i}`, stock: 12 })), { ...offer(4500, 4000, [2, 25000], [3, 36000]), addon: { on: true, product: id(25), mode: "manual", price: 10000 }, after: { on: true, product: id(24), mode: "percent", percent: 25 } });
await product(bazar, 23, "Valise cabine", "Fashion & Accessories", 25000, ["valise"], { description: "Coque rigide, quatre roues." });
const orange = await product(bazar, 24, "Enceinte sans fil", "Electronics", 18000, ["enceinte-orange", "enceinte-orange-2"], { description: "Petite enceinte avec sangle.", option_labels: { one: "enceinte", many: "enceintes" } }, [], offer(6000, 4000, [2, 32000]));
const white = await product(bazar, 25, "Lampe de chevet", "Home & Kitchen", 13000, ["lampe-blanche", "lampe-blanche-2"], { description: "Lampe de 30 cm.", option_labels: { one: "lampe", many: "lampes" } }, [], offer(4000, 4000, [2, 23000]));
await bazar.open();
const more = (size, box, q, a) => ({ items: [item("Taille et entretien", size), ...(box ? [item("Ce qu’il y a dans le colis", box)] : []), item(q, a)] });
await landing(bazar, 26, mixer, "demonstration", "bazar", "mixeur-demo", {
  hero: { title: "Vous aimez les jus frais, mais pas la vaisselle ?", text: "Alors regardez bien ce petit mixeur.", button: "Je le veux", photo: "p3" },
  show: { text: "Vous mettez vos fruits, vous appuyez, vous buvez." },
  compare: { items: [item("", "Un gros appareil, et l’évier est plein", { photo: "lib:dishes" }), item("", "Un bouton, un verre, un rinçage", { photo: "p0" }), item("", "Toujours une prise et un fil", { photo: "lib:cables" }), item("", "Il se recharge comme un téléphone", { photo: "p1" })] },
  box: { items: [item("Le mixeur et son couvercle", "380 ml, lames en inox"), item("Le câble USB", "Il se branche sur un chargeur de téléphone"), item("Le mode d’emploi", "En français")] },
  more: more("380 ml. Vous rincez le bol à l’eau.", "", "Je peux choisir la couleur ?", "Oui : jaune, bleu nuit ou corail."),
}, [3], "demo.mp4");
await landing(bazar, 27, orange, "routine", "bazar", "enceinte-orange", {
  hero: { title: "Votre téléphone joue trop bas ?", text: "Alors écoutez cette petite enceinte.", photo: "p0" },
  compare: { items: [item("", "Un fil pour chaque appareil", { photo: "lib:cables" }), item("", "Là, aucun fil à brancher", { photo: "p1" })] },
  show: { text: "Vous l’allumez, vous choisissez, elle joue.", items: [item("La sangle", "Pour l’accrocher", { x: 69.5, y: 24.8 }), item("Le haut-parleur", "Devant, bien visible", { x: 44, y: 53 }), item("Le bouton", "Un seul suffit", { x: 70.5, y: 42.5 })] },
  more: more("30 cm de large. À garder au sec.", "L’enceinte et sa sangle.", "Elle est lourde ?", "Non, elle se porte d’une main."),
}, [0]);
await landing(bazar, 28, white, "routine", "bazar", "lampe-blanche", {
  hero: { title: "Le soir, la grande lumière vous fatigue ?", text: "Alors regardez bien cette petite lampe.", photo: "p0" },
  compare: { items: [item("", "Tout traîne près du lit", { photo: "lib:shelf" }), item("", "Là, une lampe, et de la place", { photo: "p1" })] },
  show: { text: "Vous la posez, vous l’allumez, c’est tout.", items: [item("L’abat-jour", "Blanc, tout simple", { x: 32, y: 42 }), item("Le pied", "Il se pose partout", { x: 50, y: 78 })] },
  more: more("30 cm de haut. Un chiffon sec suffit.", "La lampe et sa notice.", "L’ampoule est fournie ?", "Je vous le confirme à l’appel."),
}, [0]);
console.log("ready: /s/peche /p/rouge-choix  /s/bazar /p/mixeur-demo /p/enceinte-orange /p/lampe-blanche");
