/**
 * TEST ONLY, by hand. Real photos of the owner through the real screens. The photos stay outside the project: node tests/edge/photos.mjs <folder of photos>
 * The folder holds 1-*.jpg (three colours side by side), 2-*.jpg (what is in the parcel) and 3-*.jpg (held in a hand, busy background).
 */
import { readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";
import { openEdge, sleep } from "../support/edge.mjs";

const dir = process.argv[2], [three, parcel, shoe] = ["1-", "2-", "3-"].map((p) => join(dir, readdirSync(dir).find((f) => f.startsWith(p))));
const db = createClient("http://127.0.0.1:54399", "local-anon-key", { auth: { persistSession: false } }), ok = ({ data, error }) => { if (error) throw new Error(JSON.stringify(error)); return data; };
const { user } = ok(await db.auth.signInWithPassword({ email: "owner@test.local", password: "local-test-only" }));
const store = "10000000-0000-4000-8000-000000000001", id = (n) => `40000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
/** A product as the merchant saves it: photos already reduced by the site. */
async function product(n, name, price, files, variants, labels) {
  const pid = id(n), images = [], media = [];
  for (const [i, f] of files.entries()) { const body = await sharp(f).rotate().resize(1600, 1600, { fit: "inside", withoutEnlargement: true }).webp({ quality: 85 }).toBuffer(), path = `${user.id}/${pid}/${i}.webp`; ok(await db.storage.from("product-images").upload(path, body, { contentType: "image/webp", upsert: true })); images.push({ id: `p${i}`, name: `photo ${i + 1}`, size: body.length, type: "image/webp", path }); const copy = { id: `p${i}` }; for (const [k, side] of [["s", 480], ["l", 1080]]) { copy[k] = `${user.id}/${store}/${pid}/p${i}-${k}.webp`; ok(await db.storage.from("store-media").upload(copy[k], await sharp(body).resize(side, side, { fit: "inside" }).webp({ quality: 80 }).toBuffer(), { contentType: "image/webp", upsert: true })); } media.push(copy); }
  ok(await db.from("products").upsert({ id: pid, name, slug: `essai-photo-${n}`, category: "Electronics", price, images, currency: "XOF", status: "active", description: "", benefits: [], features: [], option_labels: labels, target_country: "Côte d'Ivoire", target_language: "French", target_audience: "", marketing_tone: "Friendly" }));
  for (const [i, color] of variants.entries()) ok(await db.from("product_variants").upsert({ id: id(100 + n * 10 + i), product_id: pid, color, size: "", model: "", position: i, image_id: "p0" }));
  ok(await db.from("store_products").upsert({ store_id: store, product_id: pid, position: n, media, pricing: {} }, { onConflict: "store_id,product_id" }));
  ok(await db.from("landing_pages").delete().eq("product_id", pid)); return pid;
}
const buds = await product(1, "Écouteurs ouverts", 15000, [three, parcel], ["Violet", "Noir", "Beige"], { one: "paire", many: "paires" }), sneaker = await product(2, "Basket légère", 18000, [shoe], [], { one: "paire", many: "paires" });
const e = await openEdge({ out: process.env.PICTURES, port: 9336 }), { run, go, size, until, tap, shot, check, text } = e;
const page = async (pid) => ok(await db.from("landing_pages").select("*").eq("product_id", pid))[0];
const long = async (name) => { const h = await run(`window.scrollTo(0,0);for(const i of document.images)i.loading="eager";await Promise.all([...document.images].map(i=>i.decode().catch(()=>0)));return document.querySelector(".t-landing").getBoundingClientRect().height`); await shot(name, { width: 390, height: Math.ceil(h) }); return h; };

try {
  await size(390); await go("/sign-in"); await run(`await fetch("/api/auth/sign-in",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({email:"owner@test.local",password:"local-test-only"})});localStorage.setItem("storavid-language","fr")`);
  // A heavy photo saved on its side by the phone, with the place where it was taken inside.
  const turned = join(tmpdir(), "essai-telephone.jpg"), W = 4032, H = 3024, grain = Buffer.alloc(W * H * 3); { const d = await sharp(await sharp(shoe).resize(H, W, { fit: "fill" }).rotate(-90).toBuffer()).removeAlpha().raw().toBuffer(); let r = 7; for (let i = 0; i < d.length; i++) { r = (r * 16807) % 2147483647; grain[i] = Math.max(0, Math.min(255, d[i] + (r % 31) - 15)); } }
  const jpeg = await sharp(grain, { raw: { width: W, height: H, channels: 3 } }).jpeg({ quality: 99 }).toBuffer();
  // The hidden part a phone writes: how it was held (6: turn a quarter to the right), its name, and a place.
  const num = (n, len) => { const b = Buffer.alloc(len); if (len === 2) b.writeUInt16BE(n); else b.writeUInt32BE(n); return b; }, entry = (tag, type, count, value) => Buffer.concat([num(tag, 2), num(type, 2), num(count, 4), value]);
  const gpsAt = 8 + 2 + 3 * 12 + 4, makeAt = gpsAt + 2 + 2 * 12 + 4, latAt = makeAt + 12, tiff = Buffer.concat([Buffer.from("MM"), num(42, 2), num(8, 4), num(3, 2), entry(0x10f, 2, 12, num(makeAt, 4)), entry(0x112, 3, 1, Buffer.concat([num(6, 2), num(0, 2)])), entry(0x8825, 4, 1, num(gpsAt, 4)), num(0, 4), num(2, 2), entry(1, 2, 2, Buffer.from("N\0\0\0")), entry(2, 5, 3, num(latAt, 4)), num(0, 4), Buffer.from("PhoneEssai!\0"), ...[[5, 1], [20, 1], [0, 1]].flatMap(([x, y]) => [num(x, 4), num(y, 4)])]), body = Buffer.concat([Buffer.from("Exif\0\0"), tiff]);
  const raw = Buffer.concat([jpeg.subarray(0, 2), Buffer.from([0xff, 0xe1]), num(body.length + 2, 2), body, jpeg.subarray(2)]); writeFileSync(turned, raw);
  const meta = await sharp(turned).metadata(); console.log(`photo: ${(raw.length / 1e6).toFixed(1)} MB, ${meta.width}x${meta.height}, orientation ${meta.orientation}, hidden data ${meta.exif?.length ?? 0} bytes`);
  await go("/products/new", `document.querySelector("input[type=file]")`); await run(`window.longest=0;new PerformanceObserver(l=>{for(const t of l.getEntries())window.longest=Math.max(window.longest,t.duration)}).observe({entryTypes:["longtask"]});window.t0=performance.now()`);
  await e.send("Emulation.setCPUThrottlingRate", { rate: 4 }); await e.files("input[type=file]", [turned]);
  await until(`[...document.images].some(i=>i.src.startsWith("data:image/webp")&&i.naturalWidth)`, 40); const ms = await run("return Math.round(performance.now()-window.t0)"); await e.send("Emulation.setCPUThrottlingRate", { rate: 1 });
  const got = await run(`const i=[...document.images].find(i=>i.src.startsWith("data:image/webp"));const b=await (await fetch(i.src)).arrayBuffer();let s="";const u=new Uint8Array(b);for(let k=0;k<u.length;k+=1)s+=String.fromCharCode(u[k]);return {w:i.naturalWidth,h:i.naturalHeight,size:b.byteLength,hidden:/EXIF|Exif|GPS|PhoneEssai/.test(s),b64:i.src.split(",")[1]}`);
  check("a photo lying on its side stands up", got.h > got.w, `${meta.width}x${meta.height} became ${got.w}x${got.h}`);
  const small = async (x) => sharp(x).resize(24, 32, { fit: "fill" }).removeAlpha().raw().toBuffer(), [want, have] = [await small(await sharp(shoe).toBuffer()), await small(Buffer.from(got.b64, "base64"))]; check("and it is the right way up", want.reduce((s, v, i) => s + Math.abs(v - have[i]), 0) / want.length < 14);
  check("the place and the phone's name are gone", !got.hidden);
  check("a photo of several MB is reduced before it is sent", raw.length > 8e6 && got.size < 700_000, `${(raw.length / 1e6).toFixed(1)} MB became ${Math.round(got.size / 1000)} KB, in ${ms} ms on a phone four times slower`);
  const longest = await run("return Math.round(window.longest)"); check("the screen is never blocked for long", longest < 700, `longest pause ${longest} ms`);

  check("the test photo is a true one: on its side, with a place inside", meta.orientation === 6 && /PhoneEssai/.test(raw.toString("latin1")));
  // Photo 1, and photo 2 in the same product.
  const make = async (pid) => { await go(`/landing-pages/generate?product=${pid}&store=${store}`, `document.querySelector("#g-model")`); await sleep(600); await tap("Remplir moi-même"); await until(`document.querySelector("#answer")`, 25); for (let i = 0; i < 3; i++) { await tap("Passer"); await sleep(250); } await until(`/prête/.test(document.querySelector("h1")?.textContent)`); await until(`document.querySelectorAll("[data-palette]").length>1`, 20); await sleep(900); };
  await make(buds); let p = await page(buds), found = await run(`return [...document.querySelectorAll("[data-palette]")].map(b=>b.dataset.palette)`);
  check("photo 1: one palette for each of the three colours, and a neutral one", found.length === 4, found.join(" ")); check("photo 1: none is imposed, the page starts neutral", p.palette.color === "#3a3a38" && /plusieurs couleurs/.test(await text())); check("photo 1: kept whole", !Object.keys(p.cutouts).length);
  check("photo 2: recognised as several things, and offered for the parcel", await run(`return !!document.querySelector("[data-tip=parcel]")`)); await run(`document.querySelector("[data-tip=parcel]").scrollIntoView({block:"center"})`); await sleep(300); await shot("photo1-pret");
  await tap("L’utiliser"); await sleep(300); await tap("Noir"); await until(`!document.querySelector("[data-tip=parcel]")`); await sleep(500); p = await page(buds); const box = p.blocks.find((b) => b.type === "more").items.find((i) => i.photo);
  check("photo 2: one tap puts it under “Ce qu’il y a dans le colis”", box?.photo === "p1" && box.shows === "Noir" && /colis/.test(box.title));
  await run(`document.querySelector("[data-palette='${found[0]}']").click()`); await sleep(1200); p = await page(buds); check("not the right colour: one tap corrects it", p.palette.color === found[0], p.palette.color);
  // Photo 3.
  await make(sneaker); let q = await page(sneaker); const tones = await run(`return [...document.querySelectorAll("[data-palette]")].map(b=>b.dataset.palette)`);
  check("photo 3: kept whole, the hand is never cut with the shoe", !Object.keys(q.cutouts).length); check("photo 3: the seller reads the advice", /Posez le produit seul sur un fond clair\./.test(await text()));
  const { fromHex } = await import("../../src/lib/landing/palette.ts"), shade = fromHex(q.palette.color); check("photo 3: the colour is the shoe's lilac, and a neutral palette is offered", shade.h > 265 && shade.h < 300 && tones.includes("#3a3a38"), `${q.palette.color}, offered ${tones.join(" ")}`);
  await run(`document.querySelector("[data-tip=busy]").scrollIntoView({block:"center"})`); await sleep(300); await shot("photo3-pret");
  // The two test pages, as a buyer sees them.
  const say = (b, more) => ({ ...b, ...more }), item = (x, photo) => ({ title: "", text: x, ...(photo && { photo }) });
  ok(await db.from("landing_pages").update({ slug: "essai-ecouteurs", status: "published", blocks: p.blocks.map((b) => b.type === "hero" ? say(b, { title: "Trois couleurs, laquelle est la vôtre ?" }) : b.type === "compare" ? say(b, { items: [item("Un fil qui s’emmêle", "lib:cables"), item("Là, aucun fil à démêler", "p0")] }) : b.type === "show" ? say(b, { hidden: true }) : b) }).eq("id", p.id));
  ok(await db.from("landing_pages").update({ slug: "essai-basket", status: "published", blocks: q.blocks.map((b) => b.type === "hero" ? say(b, { title: "Vos pieds sont lourds le soir ?" }) : b.type === "show" ? say(b, { hidden: true }) : b) }).eq("id", q.id));
  await go("/p/essai-ecouteurs"); let h = await long("photo1-landing"); check("the page of photo 1 is 5 screens at most", h <= 4220, `${(h / 844).toFixed(1)} screens`);
  const inBox = async () => run(`const d=[...document.querySelectorAll("[data-part=more] details")].find(d=>/colis/.test(d.innerText));if(!d)return "hidden";d.open=true;return d.querySelector("[data-parcel]")?"shown":"no photo"`);
  const first = await inBox(); await run(`[...document.querySelectorAll("[data-part=offers] input")].find(i=>i.value==="Noir").click()`); await sleep(500); const black = await inBox(); await run(`document.querySelector("[data-part=more]").scrollIntoView()`); await sleep(400); await shot("photo2-colis");
  check("photo 2: shown only to a buyer who chose the black one", first !== "shown" && black === "shown", `violet: ${first}, black: ${black}`);
  await go("/p/essai-basket"); h = await long("photo3-landing"); check("the page of photo 3 is 5 screens at most, photo whole", h <= 4220 && await run(`const i=document.querySelector("[data-part=hero] img"),r=i.getBoundingClientRect();return Math.abs(r.width/r.height-i.naturalWidth/i.naturalHeight)<0.02`), `${(h / 844).toFixed(1)} screens`);
  check("no script error on any screen", !e.errors.length, e.errors.slice(0, 3).join(" | "));
} catch (x) { check("the test ran to the end", false, x.stack); await shot("arret-photos"); } finally { e.close(); }
console.log(`${e.results.filter(Boolean).length} of ${e.results.length}`);
process.exit(e.results.every(Boolean) ? 0 : 1);
