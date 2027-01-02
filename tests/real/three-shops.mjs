/**
 * BY HAND ONLY: three shops in three countries, ordered from like a buyer in the real Edge, with the lines read back from a real test Google Sheet.
 *   GOOGLE_SERVICE_ACCOUNT_FILE=... node tests/support/dev.mjs --built --no-owner --real-google
 *   GOOGLE_SERVICE_ACCOUNT_FILE=... PICTURES=dir node tests/real/three-shops.mjs <folder from scripts/theme-art.mjs> <link of a test Sheet>
 * The database lives in this computer's memory and every buyer is invented. Each run writes in new tabs it makes itself.
 */
import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { connectSheet, proveSheet, startProof } from "../../src/lib/server/sheets.ts";
import { spreadsheetId, startColumns } from "../../src/lib/sheets/format.ts";
import { openEdge, sleep } from "../support/edge.mjs";
import { ANON_KEY, OWNER, SERVICE_KEY } from "../support/local-supabase.ts";
import { addSheetForTest, readTab, writeCells } from "./by-hand.mjs";

const art = process.argv[2], sheet = spreadsheetId(process.argv[3]), url = "http://127.0.0.1:54399", mark = Date.now().toString(36).slice(-4).toUpperCase();
for (const f of ["pousse-demo", "themes-demo"]) { const s = spawnSync(process.execPath, [`tests/support/${f}.mjs`, art], { encoding: "utf8" }); if (s.status) throw new Error(s.stderr); }
const db = createClient(url, ANON_KEY, { auth: { persistSession: false } }), ok = ({ data, error }) => { if (error) throw new Error(JSON.stringify(error)); return data; };
ok(await db.auth.signInWithPassword({ email: "owner@test.local", password: "local-test-only" }));
const e = await openEdge({ out: process.env.PICTURES }), { run, go, size, until, text, tap, shot, send } = e;
const P = (n) => `10000000-0000-4000-8000-${String(n).padStart(12, "0")}`, T = (n) => `20000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const AD = "?utm_source=facebook&utm_campaign=essai&utm_content=video1", SOURCE = "facebook / essai / video1";

const shops = [
  { slug: "pousse", name: "Pousse", country: "Côte d'Ivoire", code: "CI", currency: "XOF", store: P(1), typed: "07 01 02 03 04", phone: "+2250701020304", city: "Abidjan", place: "Abidjan, Cocody, rue 12", prefix: "+225", fee: 0, unit: "FCFA",
    simple: { path: "gel-visage", product: P(3), total: 8500 }, landing: { slug: "serum-routine", product: P(2), total: 12000 },
    full: { path: "serum-hydratant", product: P(2), pick: ["size", "30 ml"], offer: 21000, addon: 6500, addonName: "Gel visage", after: 6000, afterName: "Crème solaire", cost: 3500, other: 6500 } },
  { slug: "bazar", name: "Bazar", country: "Cameroon", code: "CM", currency: "XAF", store: T(2), typed: "6 71 23 45 67", phone: "+237671234567", city: "Douala", place: "Douala, Akwa, rue 5", prefix: "+237", fee: 1000, unit: "FCFA",
    simple: { path: "valise-cabine", product: T(23), total: 25000 }, landing: { slug: "mixeur-demo", product: T(22), total: 14000 },
    full: { path: "mixeur-portable", product: T(22), pick: ["color", "Bleu nuit"], offer: 25000, addon: 10000, addonName: "Lampe de chevet", after: 13500, afterName: "Enceinte sans fil", cost: 4500, other: 4000 } },
  { slug: "peche", name: "Pêche", country: "Morocco", code: "MA", currency: "MAD", store: T(1), typed: "06 12 34 56 78", phone: "+212612345678", city: "Casablanca", place: "Casablanca, Maarif, rue 8", prefix: "+212", fee: 0, unit: "DH",
    simple: { path: "parfum-rose", product: T(12), total: 299 }, landing: { slug: "rouge-choix", product: T(11), total: 179, two: ["Rose", "Terre"] },
    full: { path: "rouge-a-levres", product: T(11), pick: ["color", "Rouge"], offer: 179, addon: 119, addonName: "Huile visage", after: 103.2, afterName: "Crème de nuit", cost: 28, other: 35 } },
];
const fill = (values, where = "main") => run(`const d=document.querySelector(${JSON.stringify(where)});for(const [k,v] of Object.entries(${JSON.stringify(values)})){const i=d.querySelector('input[name="'+k+'"]');if(!i)continue;Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(i,v);i.dispatchEvent(new Event("input",{bubbles:true}))}`);
const who = (s, n) => ({ name: `Cliente Essai ${s.code}${n} ${mark}`, phone: s.typed, city: s.city, address: s.place.replace(/^[^,]*, /, ""), place: s.place });
const ordersOf = async (name) => ok(await db.from("orders").select("*").eq("customer_name", name));
const itemsOf = async (o) => ok(await db.from("order_items").select("*").eq("order_id", o.id));
const thanks = () => until(`/Commande enregistrée/.test(document.body.innerText)`, 15);
const stockOf = async (table, id) => ok(await db.from(table).select("stock").eq("id", id).single()).stock;
const money = (n) => n.toFixed(Number.isInteger(n) ? 0 : 2).replace(".", ",").replace(/\B(?=(\d{3})+(?!\d))/g, " ");
const book = {};

try {
  // One tab for each shop in the real Sheet, connected the way the merchant does it.
  const config = { url, anonKey: ANON_KEY, serviceKey: SERVICE_KEY };
  for (const s of shops) {
    s.tab = await addSheetForTest(sheet, `${s.code} ${s.name} ${mark}`);
    if (s === shops[0]) { const { code } = await startProof(config, OWNER.id, sheet); await writeCells(sheet, s.tab.title, [{ cells: "C4", values: [[code]] }]); await proveSheet(config, OWNER.id, sheet); }
    await connectSheet(config, OWNER.id, { id: null, storeId: s.store, sheet, tabId: s.tab.sheetId, language: "en", columns: startColumns() });
  }
  e.check("three tabs of the real test Sheet are connected, one for each shop", true, shops.map((s) => s.tab.title).join(", "));
  await size(390);
  for (const s of shops) {
    const say = (name, good, detail) => e.check(`${s.country}: ${name}`, good, detail), base = `/s/${s.slug}`;
    // 1. From the shop, a product without options.
    ok(await db.from("products").update({ stock: 5 }).eq("id", s.simple.product));
    await go(`${base}/products/${s.simple.path}`); await tap("Commander"); await until(`location.pathname.endsWith("checkout")&&document.querySelector("main form input[name=name]")`); await sleep(700);
    say("the phone field shows its country code", (await text()).includes(`(${s.prefix})`));
    await fill(who(s, 1)); await sleep(3200); await tap("Confirmer"); await thanks();
    const [a] = await ordersOf(who(s, 1).name);
    say("order from the shop: price worked out by the server, currency, phone", a && Number(a.total) === s.simple.total + s.fee && a.currency === s.currency && a.customer_contact === s.phone, a && `${a.total} ${a.currency}, ${a.customer_contact}`);
    say("order from the shop: one piece leaves the stock", await stockOf("products", s.simple.product) === 4);

    // 2. From the landing page reached through an ad, with the panel.
    await go(`/p/${s.landing.slug}${AD}`); await sleep(700);
    if (s.landing.two) {
      await run(`document.querySelectorAll("[data-part=offers] input[type=radio]");const q=[...document.querySelectorAll("[data-part=offers] fieldset")].find(f=>/2 rouges/.test(f.innerText));q.querySelectorAll("input")[1].click()`); await sleep(500);
      await run(`const d=[...document.querySelectorAll("[data-part=offers] li")][1];[...d.querySelectorAll("input")].find(i=>i.value===${JSON.stringify(s.landing.two[1])}).click()`); await sleep(1200);
    }
    await run(`document.querySelector("[data-part=hero] a[role=button]").click()`); await until(`document.querySelector("[role=dialog] input[name=name]")`); await sleep(600);
    await fill(who(s, 2), "[role=dialog]"); await sleep(3000); await shot(`${s.slug}-panneau`); await run(`document.querySelector("[role=dialog] form").requestSubmit()`); await thanks(); await shot(`${s.slug}-merci-landing`);
    const [b] = await ordersOf(who(s, 2).name), lines = b ? await itemsOf(b) : [];
    say("order from the landing page, in the panel", b && Number(b.total) === s.landing.total + s.fee && b.currency === s.currency && b.customer_contact === s.phone && !!b.page_id, b && `${b.total} ${b.currency}`);
    if (s.landing.two) say("two pieces, one shade each", lines.length === 2 && s.landing.two.every((c) => lines.some((l) => JSON.stringify(l).includes(c))), lines.map((l) => l.name ?? l.title ?? "").join(" + "));
    say("the ad it came from", [b?.utm_source, b?.utm_campaign, b?.utm_content].join(" / ") === SOURCE, [b?.ad_source, b?.utm_source, b?.utm_campaign, b?.utm_content].join(" | "));

    // 3. A variant, the offer for two, the extra, then the offer after the order.
    await go(`${base}/products/${s.full.path}`); await sleep(500);
    await run(`[...document.querySelectorAll("main input[type=radio]")].find(i=>i.value===${JSON.stringify(s.full.pick[1])}).click()`); await sleep(400);
    await run(`const q=[...document.querySelectorAll("main fieldset")].at(-1);q.querySelectorAll("input")[1].click()`); await sleep(900); await shot(`${s.slug}-produit-offre`);
    const { data: variants } = await db.from("product_variants").select("id, stock, color, size, model").eq("product_id", s.full.product).eq(s.full.pick[0], s.full.pick[1]).order("position"), v = variants.find((x) => x.stock > 0);
    const two = s.full.offer, due = two + s.full.addon + s.fee, shown = await text();
    say("the offer for two is the price shown", shown.replace(/\s/g, " ").includes(`${money(two)} ${s.unit}`), `${money(two)} ${s.unit}`);
    await tap("Commander"); await until(`location.pathname.endsWith("checkout")&&document.querySelector("main form input[type=checkbox]")`); await sleep(700);
    const before = await run(`return document.querySelector("main form input[type=checkbox]").checked`);
    await run(`document.querySelector("main form input[type=checkbox]").click()`); await fill(who(s, 3)); await sleep(3200); await shot(`${s.slug}-commande`);
    await tap("Confirmer"); await until(`/met aussi/.test(document.body.innerText)`, 15); await sleep(500); await shot(`${s.slug}-offre-apres`);
    await tap("Oui, ajouter à mon colis"); await until(`/ajouté à votre colis/.test(document.body.innerText)`); await sleep(600); await shot(`${s.slug}-merci`);
    const [c] = await ordersOf(who(s, 3).name), all = c ? await itemsOf(c) : [];
    say("variant + offer for two + extra + offer after the order: one order, right total", !before && c && Math.abs(Number(c.total) - (due + s.full.after)) < 0.005 && c.currency === s.currency && [s.full.addonName, s.full.afterName].every((n) => all.some((l) => JSON.stringify(l).includes(n))), c && `${two} + ${s.full.addon} + ${s.fee} + ${s.full.after} = ${c.total} ${c.currency}`);
    say("two pieces of that variant leave the stock", await stockOf("product_variants", v.id) === v.stock - 2, `${v.stock} then ${await stockOf("product_variants", v.id)}`);
    book[s.code] = [a, b, c];
  }

  // The margin the merchant sees, and the orders, in their own space.
  await go("/sign-in"); await run(`await fetch("/api/auth/sign-in",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({email:"owner@test.local",password:"local-test-only"})});localStorage.setItem("storavid-language","fr")`);
  await size(1280);
  for (const s of shops) {
    await go(`/stores/${s.store}/offers/${s.full.product}`, `/Vous gardez/.test(document.body.innerText)`); const base2 = s.full.offer, left = base2 - 2 * s.full.cost - s.full.other, seen = (await text()).replace(/\s+/g, " ");
    e.check(`${s.country}: the margin of the offer for two`, seen.includes(`${money(left)} ${s.unit}`), `${base2} - 2 x ${s.full.cost} - ${s.full.other} = ${left}`);
  }

  // Hard cases, in the Ivory Coast shop.
  await size(390); const s = shops[0], checkout = async (path = s.simple.path) => { await run("localStorage.removeItem('x')"); await go(`/s/pousse/products/${path}`); await tap("Commander"); await until(`location.pathname.endsWith("checkout")&&document.querySelector("main form input[name=name]")`); await sleep(700); };
  const fresh = (n) => ({ ...who(s, n), phone: `07 09 00 00 ${String(n).padStart(2, "0")}` });
  ok(await db.from("products").update({ stock: 20 }).eq("id", s.simple.product));
  await checkout(); await fill(fresh(4)); await sleep(3200);
  await run(`const b=[...document.querySelectorAll("button")].find(x=>x.textContent.trim()==="Confirmer");b.click();b.click();document.querySelector("main form").requestSubmit();b.click()`); await thanks(); await sleep(1500);
  e.check("four taps on the button: one order only", (await ordersOf(fresh(4).name)).length === 1 && await stockOf("products", s.simple.product) === 19);

  await checkout(); await fill(fresh(5)); await sleep(3200);
  await send("Network.emulateNetworkConditions", { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 }); await tap("Confirmer"); await until(`document.querySelector("main [role=alert]")`, 10); await sleep(500);
  const kept = await run(`return document.querySelector('input[name=name]').value`), said = await run(`return document.querySelector("main [role=alert]")?.innerText??""`); await shot("coupure");
  await send("Network.emulateNetworkConditions", { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 }); const none = (await ordersOf(fresh(5).name)).length;
  await tap("Confirmer"); await thanks();
  e.check("connection cut: a message, nothing lost; back again: one order", kept === fresh(5).name && !!said && none === 0 && (await ordersOf(fresh(5).name)).length === 1, said);

  // The answer is lost on the way back: the order exists, and sending again must not make a second one.
  await checkout(); await fill(fresh(6)); await sleep(3200);
  await run(`const f=window.fetch;let n=0;window.fetch=async(u,o)=>{const r=await f(u,o);if(String(u?.url??u).includes("place_store_order")&&!n++)throw new TypeError("Failed to fetch");return r}`);
  await tap("Confirmer"); await until(`document.querySelector("main [role=alert]")`, 10); await tap("Confirmer"); await thanks();
  e.check("answer lost after the order was recorded, then sent again: still one order", (await ordersOf(fresh(6).name)).length === 1);

  // The last piece, two buyers at the same moment.
  ok(await db.from("products").update({ stock: 1 }).eq("id", s.simple.product));
  await checkout(); await fill(fresh(7)); await sleep(3200);
  await run(`const f=window.fetch;window.both=[];window.fetch=async(u,o)=>{if(!String(u?.url??u).includes("place_store_order"))return f(u,o);const b=JSON.parse(o.body),again={...o,body:JSON.stringify({...b,p_request:crypto.randomUUID(),p_name:${JSON.stringify(fresh(8).name)},p_phone:"+2250709000008"})};const [x,y]=await Promise.all([f(u,o),f(u,again)]);window.both=[await x.clone().json(),await y.clone().json()];return x}`);
  await tap("Confirmer"); await until("window.both.length===2"); const both = await run("return window.both"), sold = [...await ordersOf(fresh(7).name), ...await ordersOf(fresh(8).name)];
  e.check("the last piece ordered twice at once: one order, the other is told", sold.length === 1 && both.filter((x) => x.error).length === 1 && await stockOf("products", s.simple.product) === 0, both.map((x) => x.error ?? "ordered").join(", "));
  await go(`/s/pousse/products/${s.simple.path}`); e.check("then the product says it is sold out", /Épuisé/.test(await text()));

  // Prices changed in the browser.
  ok(await db.from("products").update({ stock: 20 }).eq("id", s.simple.product)); await checkout(); await fill(fresh(9)); await sleep(3200);
  await run(`const f=window.fetch;window.seen=[];window.fetch=async(u,o)=>{if(!String(u?.url??u).includes("place_store_order"))return f(u,o);const b=JSON.parse(o.body);b.p_total=1;b.p_lines=b.p_lines.map(l=>({...l,price:1,unit_price:1,total:1}));const r=await f(u,{...o,body:JSON.stringify(b)});window.seen.push(await r.clone().json());return r};document.body.querySelectorAll("strong,span").forEach(x=>{if(/8.500/.test(x.textContent)&&!x.children.length)x.textContent="1 FCFA"})`);
  await tap("Confirmer"); await until("window.seen.length"); await sleep(800);
  e.check("a price changed in the browser is refused, and nothing is recorded", (await run("return window.seen[0]?.error")) === "price_changed" && !(await ordersOf(fresh(9).name)).length, await run("return window.seen[0]?.error"));
  await run(`const f=window.fetch;window.fetch=f`);

  // What the real Sheet holds.
  const expected = { CI: 3 + 4, CM: 3, MA: 3 }, sheets = {};
  for (const x of shops) for (let i = 0; i < 20; i++) { const [titles, ...rows] = (await readTab(sheet, x.tab.sheetId)).rows; sheets[x.code] = { titles, rows: rows.map((r) => Object.fromEntries(titles.map((t, k) => [t, r[k] ?? ""]))), tab: x.tab.title, gid: x.tab.sheetId }; const last = sheets[x.code].rows.find((r) => r["Customer Name"] === who(x, 3).name); if (rows.length >= expected[x.code] && last && Number(String(last["Cash to Collect"]).replace(/[^\d.,]/g, "").replace(",", ".")) === Number(book[x.code][2].total)) break; await sleep(5000); }
  for (const x of shops) {
    const { rows } = sheets[x.code], mine = [1, 2, 3].map((n) => rows.filter((r) => r["Customer Name"] === who(x, n).name));
    e.check(`${x.country}: its lines are in the real Sheet, once each, and only its own`, rows.length === expected[x.code] && mine.every((m) => m.length === 1) && rows.every((r) => r["Country Code"] === x.code && r.Currency === x.currency), `${rows.length} lines in ${x.tab.title}`);
    e.check(`${x.country}: total, phone and Ad Source in the real Sheet`, mine.every(([r], i) => r && Number(String(r["Cash to Collect"]).replace(/[^\d.,]/g, "").replace(",", ".")) === Number(book[x.code][i].total) && r.Phone === x.phone) && mine[1][0]?.["Ad Source"] === SOURCE && !mine[0][0]?.["Ad Source"], mine.map(([r]) => r && `${r["Cash to Collect"]} ${r.Currency} ${r.Phone} ${r["Ad Source"] || "-"}`).join(" | "));
  }
  if (process.env.PICTURES) writeFileSync(`${process.env.PICTURES}/sheet.json`, JSON.stringify(sheets));
  e.check("no script error on any screen", !e.errors.length, e.errors.slice(0, 3).join(" | "));
} catch (x) { e.check("the test ran to the end", false, x.stack); await shot("arret"); } finally { e.close(); }
console.log(`${e.results.filter(Boolean).length} of ${e.results.length}`);
process.exit(e.results.every(Boolean) ? 0 : 1);
