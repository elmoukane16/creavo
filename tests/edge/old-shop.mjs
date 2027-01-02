/**
 * TEST ONLY, by hand. Shops made before the themes, on the version online and then on this one, with the same database carried from one to the other:
 *   node tests/edge/old-shop.mjs <folder of the older version, built> <folder from scripts/theme-art.mjs>
 * Every screen must be the same picture, with the same words and links, and the older orders must still be there.
 */
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";
import { openEdge, sleep } from "../support/edge.mjs";
import { ANON_KEY, OWNER, SERVICE_KEY, startLocalSupabase } from "../support/local-supabase.ts";

const [, , older, art] = process.argv, url = "http://127.0.0.1:54399", supabase = await startLocalSupabase(54399, "0016");
const db = createClient(url, ANON_KEY, { auth: { persistSession: false } }), ok = ({ data, error }) => { if (error) throw new Error(JSON.stringify(error)); return data; };
ok(await db.auth.signInWithPassword({ email: OWNER.email, password: "local-test-only" }));
const id = (n) => `30000000-0000-4000-8000-${String(n).padStart(12, "0")}`, paths = [];
for (const [n, layout] of ["classic", "boutique"].entries()) {
  const store = id(n + 1), slug = `ancienne-${n + 1}`;
  ok(await db.from("stores").insert({ id: store, name: `Boutique ${n + 1}`, currency: "XOF", status: "active" }));
  const front = { store_id: store, slug, tagline: "Livraison partout", about: "Depuis 2024.", phone: "+221 77 000 00 00", whatsapp: "+221 77 000 00 00", delivery_note: "Livraison en 24 h.", returns_note: "Retour sous 7 jours." };
  const made = await db.from("storefronts").insert({ ...front, layout }); if (made.error) ok(await db.from("storefronts").insert(front));
  for (const [i, [name, file, price]] of [["Casque audio", "casque-bleu", 20000], ["Mixeur portable", "mixeur-jaune", 14000], ["Valise cabine", "valise", 25000]].entries()) {
    const product = id(10 * (n + 1) + i), images = [], media = [], body = readFileSync(`${art}/${file}.webp`);
    ok(await db.storage.from("product-images").upload(`${OWNER.id}/${product}/0.webp`, body, { contentType: "image/webp", upsert: true })); images.push({ id: "p0", name: file, size: body.length, type: "image/webp", path: `${OWNER.id}/${product}/0.webp` });
    const copy = { id: "p0" }; for (const [k, side] of [["s", 480], ["l", 1080]]) { copy[k] = `${OWNER.id}/${store}/${product}/p0-${k}.webp`; ok(await db.storage.from("store-media").upload(copy[k], await sharp(body).resize(side).webp().toBuffer(), { contentType: "image/webp", upsert: true })); } media.push(copy);
    ok(await db.from("products").insert({ id: product, name, slug: `${name.toLowerCase().replace(/[^a-z]+/g, "-")}-${n}`, category: "Electronics", price, images, currency: "XOF", status: "active", description: "Une phrase de description.", benefits: ["Léger", "Solide"], features: ["30 cm"], target_country: "Senegal", target_language: "French", target_audience: "", marketing_tone: "Friendly" }));
    if (!i) for (const [k, color] of ["Noir", "Bleu"].entries()) ok(await db.from("product_variants").insert({ product_id: product, color, position: k }));
    ok(await db.from("store_products").insert({ store_id: store, product_id: product, position: i, media }));
  }
  ok(await db.from("storefronts").update({ status: "published" }).eq("store_id", store));
  ok(await db.from("landing_pages").insert({ id: id(50 + n), product_id: id(10 * (n + 1) + 1), store_id: store, slug: `ancienne-page-${n + 1}`, title: "Mixeur portable", headline: "Un jus frais, partout", benefits: ["Léger"], price: 13000, currency: "XOF", status: "published" }));
  paths.push(`/s/${slug}`, `/s/${slug}/products`, `/s/${slug}/products/casque-audio-${n}`, `/s/${slug}/cart`, `/s/${slug}/info`, `/p/ancienne-page-${n + 1}`);
}
let app; const start = async (cwd) => { app = spawn(process.execPath, [`${process.cwd()}/node_modules/next/dist/bin/next`, "start", "-p", "3210"], { cwd, stdio: "ignore", env: { ...process.env, NEXT_PUBLIC_SUPABASE_URL: url, NEXT_PUBLIC_SUPABASE_ANON_KEY: ANON_KEY, SUPABASE_SERVICE_ROLE_KEY: SERVICE_KEY, OWNER_USER_ID: "", GEMINI_API_KEY: "" } }); for (let i = 0; i < 120; i++) { if (await fetch("http://localhost:3210/terms").then((r) => r.ok, () => false)) return; await sleep(250); } throw new Error("did not start"); };
// A browser of its own for each version: nothing remembered from one can be taken for the other.
let e = await openEdge({ port: 9335 }), { run, go, size, until, send } = e;
const order = async (name, phone) => { await size(390); await go("/p/ancienne-page-1"); await sleep(3500); await run(`for(const [k,v] of Object.entries({name:${JSON.stringify(name)},phone:${JSON.stringify(phone)},city:"Dakar",address:"Médina"})){const i=document.querySelector('form [name="'+k+'"]');if(!i)continue;Object.getOwnPropertyDescriptor(i.tagName==="TEXTAREA"?HTMLTextAreaElement.prototype:HTMLInputElement.prototype,"value").set.call(i,v);i.dispatchEvent(new Event("input",{bubbles:true}))}document.querySelector("form [type=submit]").click()`); await until(`/Merci|reçue|enregistrée/i.test(document.querySelector("[role=status]")?.innerText??"")`, 12); const said = await run(`return document.querySelector("form [role=alert],[role=status]")?.innerText??document.body.innerText.slice(-300)`).catch(() => ""); const made = ok(await db.from("orders").select("*").eq("customer_name", name)); if (!made.length) console.log("no order:", said); return made; };
const look = async () => { const out = {}; for (const width of [390, 1280]) { await size(width); for (const p of paths) { await go(p); await run(`for(const i of document.images)i.loading="eager";await Promise.all([...document.images].map(i=>i.decode().catch(()=>0)));document.activeElement?.blur()`); await sleep(250); const { data } = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: true, clip: { x: 0, y: 0, width, height: await run("return Math.min(5000,document.documentElement.scrollHeight)"), scale: 0.5 } }); out[`${p} ${width}`] = { png: Buffer.from(data, "base64"), words: await run("return document.body.innerText"), links: await run(`return [...document.querySelectorAll("a[href]")].map(a=>a.getAttribute("href")).join("\\n")`) }; } } return out; };

try {
  await start(older); const first = await order("Client inventé avant", "771234567"), before = await look(); app.kill(); await sleep(800);
  const kept = (await supabase.db.query("select * from orders order by id")).rows;
  for (const f of ["0017_google_sheets", "0018_themes_offers"]) await supabase.db.exec(readFileSync(`supabase/migrations/${f}.sql`, "utf8"));
  const asked = await fetch("http://localhost:3210/").then(() => "still on", () => "stopped"); e.close(); await sleep(500); e = await openEdge({ port: 9338 }); ({ run, go, size, until, send } = e); e.check("the older version is stopped before the new one answers", asked === "stopped");
  await start(process.cwd()); const after = await look(), moved = [], words = [], links = []; let worst = 0;
  for (const k of Object.keys(before)) {
    const [a, b] = await Promise.all([before[k].png, after[k].png].map((p) => sharp(p).removeAlpha().raw().toBuffer({ resolveWithObject: true })));
    let n = 0; if (a.data.length !== b.data.length) n = 1e9; else for (let i = 0; i < a.data.length; i += 3) if (Math.abs(a.data[i] - b.data[i]) + Math.abs(a.data[i + 1] - b.data[i + 1]) + Math.abs(a.data[i + 2] - b.data[i + 2]) > 24) n++;
    const share = (n * 300) / a.data.length; worst = Math.max(worst, share); if (share > 0.05) { moved.push(`${k} ${share.toFixed(2)} %`); await sharp(before[k].png).toFile(`${process.env.PICTURES ?? "."}/diff-avant.png`); await sharp(after[k].png).toFile(`${process.env.PICTURES ?? "."}/diff-apres.png`); }
    if (before[k].words !== after[k].words) words.push(k); if (before[k].links !== after[k].links) links.push(k);
  }
  e.check(`${Object.keys(before).length} screens of two shops without a theme look the same`, !moved.length, moved.join(", ") || `largest difference ${worst.toFixed(3)} % of the points`);
  const sample = before[`${paths[2]} 390`].words; e.check("the screens really hold the shop", /Casque audio/.test(sample) && /20.000/.test(sample) && /Casque audio/.test(after[`${paths[2]} 390`].words) && Object.values(before).every((x) => x.words.length > 60), `${sample.replace(/\s+/g, " ").slice(0, 90)}…`);
  e.check("the same words on every screen", !words.length, words.join(", ")); e.check("the same links on every screen", !links.length, links.join(", "));
  const now = (await supabase.db.query("select * from orders order by id")).rows; e.check("the order from before is untouched", first.length === 1 && kept.every((o, i) => Object.keys(o).every((c) => JSON.stringify(o[c]) === JSON.stringify(now[i][c]))), `${kept.length} order`);
  const [next] = await order("Client inventé après", "781234568"); e.check("the same page still takes orders, at its own price", next && Number(next.total) === 13000 && next.currency === "XOF", next && `${next.total} ${next.currency}`);
} catch (x) { e.check("the test ran to the end", false, x.stack); } finally { e.close(); app?.kill(); await supabase.stop(); }
console.log(`${e.results.filter(Boolean).length} of ${e.results.length}`);
process.exit(e.results.every(Boolean) ? 0 : 1);
