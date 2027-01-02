/**
 * TEST ONLY, by hand: what the buyer sees of their own choice, a shop that changes country, one seller who never sees another, and no AI without its key.
 *   node tests/support/dev.mjs --built --no-owner --no-ai      then      PICTURES=dir node tests/edge/guards.mjs <folder from scripts/theme-art.mjs>
 */
import { spawnSync } from "node:child_process";
import { createClient } from "@supabase/supabase-js";
import { openEdge, sleep } from "../support/edge.mjs";

for (const f of ["pousse-demo", "themes-demo"]) { const s = spawnSync(process.execPath, [`tests/support/${f}.mjs`, process.argv[2]], { encoding: "utf8" }); if (s.status) throw new Error(s.stderr); }
const client = () => createClient("http://127.0.0.1:54399", "local-anon-key", { auth: { persistSession: false } }), ok = ({ data, error }) => { if (error) throw new Error(JSON.stringify(error)); return data; };
const owner = client(), other = client(), visitor = client(), me = ok(await owner.auth.signInWithPassword({ email: "owner@test.local", password: "local-test-only" })).user, them = ok(await other.auth.signInWithPassword({ email: "merchant@test.local", password: "local-test-only" })).user;
const e = await openEdge({ out: process.env.PICTURES, port: 9337 }), { run, go, size, until, tap, shot, check, text } = e;
const signIn = (email) => run(`await fetch("/api/auth/sign-in",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({email:${JSON.stringify(email)},password:"local-test-only"})});localStorage.setItem("storavid-language","fr")`);
const parcel = () => run(`return [...document.querySelectorAll("[data-part=box] [data-parcel]")].map(x=>x.dataset.parcel+":"+(x.querySelector("figcaption")?.textContent??""))`), STORE = "10000000-0000-4000-8000-000000000001";
const choose = (part, value) => run(`[...document.querySelectorAll("${part} input[type=radio]")].find(i=>i.value===${JSON.stringify(value)}).click()`), many = (n) => run(`const f=[...document.querySelectorAll("[data-part=offers] fieldset")].find(f=>/2 (mixeurs|rouges)/.test(f.innerText)&&/3 (mixeurs|rouges)/.test(f.innerText));f.querySelectorAll("input")[${n - 1}].click()`);

try {
  await size(390);
  // 1. In the parcel: the buyer's own piece and colour.
  await go("/p/mixeur-demo"); const one = await parcel(); await choose("[data-part=offers]", "Bleu nuit"); await sleep(400); const blue = await parcel(); await run(`document.querySelector("[data-part=box]").scrollIntoView()`); await sleep(500); await shot("colis-1");
  check("in the parcel: one piece, in the chosen colour", one.length === 1 && /Jaune/.test(one[0]) && blue.length === 1 && /Bleu nuit/.test(blue[0]), `${one} then ${blue}`);
  await many(2); await sleep(400); await tap("Choisir chaque pièce"); await sleep(300); await run(`const d=[...document.querySelectorAll("[data-part=offers] li")][1];[...d.querySelectorAll("input")].find(i=>i.value==="Corail").click()`); await sleep(900); const two = await parcel(); await run(`document.querySelector("[data-part=box]").scrollIntoView()`); await sleep(500); await shot("colis-2");
  check("with the offer for two: two pieces, each in its colour", two.length === 2 && /Bleu nuit/.test(two[0]) && /Corail/.test(two[1]) && /2 mixeurs/.test(await run(`return document.querySelector("[data-part=box]").innerText`)), two.join(" + "));
  await go("/p/enceinte-orange");
  // 2 and 3. The Choice page.
  await go("/p/rouge-choix"); const answers = () => run(`return [...document.querySelectorAll("[data-part=compare] img[data-follows]")].map(i=>i.getAttribute("src"))`), rose = await answers(); await choose("[data-part=choice]", "Terre"); await sleep(600); const earth = await answers();
  check("“Avec celui-ci” follows the chosen shade", rose.length === 2 && earth.length === 2 && new Set(earth).size === 1 && rose[0] !== earth[0], earth[0]?.split("/").pop()); await run(`document.querySelector("[data-part=compare]").scrollIntoView()`); await sleep(500); await shot("choix-suit");
  await many(3); await sleep(900); const rows = await run(`return document.querySelectorAll("[data-part=offers] li").length`); const pick = (n, v, where = "[data-part=offers]") => run(`const d=[...document.querySelectorAll('${where} li')][${n}];[...d.querySelectorAll("input")].find(i=>i.value===${JSON.stringify(v)}).click()`);
  await pick(1, "Rose"); await sleep(300); await run(`document.querySelector("[data-part=offers]").scrollIntoView()`); await sleep(900); await shot("choix-pieces");
  await run(`document.querySelector("[data-part=compare] a[role=button]").click()`); await until(`document.querySelector("[role=dialog] li")`); await sleep(500); await pick(2, "Rouge", "[role=dialog]"); await sleep(1200); const panel = await run(`return document.querySelector("[role=dialog]").innerText.replace(/\\s+/g," ")`); await shot("choix-panneau");
  check("in the panel too, nothing shows under the order button", await run(`const b=document.querySelector("[role=dialog] button[type=submit]").parentElement.getBoundingClientRect();return b.bottom>=innerHeight-1`));
  check("three pieces: a shade for each, in the page and in the panel", rows === 3 && /Terre \/ Mat, Rose \/ Mat, Rouge \/ Mat/.test(panel) && /249/.test(panel), panel.slice(0, 90));
  // 4. The bars.
  const see = []; for (const p of ["/s/pousse", "/s/bazar", "/s/peche", "/s/pousse/products/serum-hydratant", "/s/bazar/products/casque-audio", "/s/peche/products/rouge-a-levres"]) { await go(p); await run("window.scrollTo(0,160)"); await sleep(400); const b = await run(`const b=document.querySelector(".t-bar"),r=b.getBoundingClientRect(),c=getComputedStyle(b);return {c:c.backgroundColor,l:r.left,r:innerWidth-r.right,b:innerHeight-r.bottom,inner:getComputedStyle(b.firstElementChild).backgroundColor}`); if (!/^rgb\(/.test(b.c) || !/^rgb\(/.test(b.inner) || b.l > 0 || b.r > 0 || b.b > 0) see.push(`${p} ${JSON.stringify(b)}`); if (/bazar/.test(p)) await shot(p.includes("products") ? "barre-produit" : "barre-accueil"); }
  check("the bar at the bottom is opaque from side to side, in the three shops", !see.length, see.join(" | "));

  const over = []; for (const p of ["/s/bazar/products/mixeur-portable", "/s/bazar/products/casque-audio", "/s/pousse/products/serum-hydratant", "/s/pousse/products/gel-visage", "/s/peche/products/rouge-a-levres"]) for (const w of [320, 390]) { await size(w); await go(p); const gap = await run(`const n=[...document.querySelectorAll("header .t-title")].find(x=>x.offsetParent).getBoundingClientRect(),i=document.querySelector("article .t-strip img").getBoundingClientRect();return Math.round(i.top-n.bottom)`); if (gap < 0) over.push(`${p} ${w}: ${gap}`); if (w === 390 && /mixeur/.test(p)) await shot("bazar-nom"); } await size(390);
  check("on a product page the shop's name is never behind the photo", !over.length, over.join(", "));

  // Without a key for the AI, nothing speaks of it, and the page is made all the same.
  await go("/sign-in"); await signIn("owner@test.local"); await go(`/landing-pages/generate?product=10000000-0000-4000-8000-000000000003&store=${STORE}`, `document.querySelector("#g-model")`); await sleep(1200);
  const words = await text(); await shot("sans-cle"); check("no key: the AI is not mentioned", !/\bIA\b/.test(words.replace(/Landing pages/g, "")), (words.match(/.{0,40}\bIA\b.{0,40}/) ?? [""])[0]);
  await tap("Remplir moi-même"); check("no key: the page is made all the same", await until(`/brouillon est enregistré/i.test(document.body.innerText)`, 25));

  // A shop that changes country.
  await size(1280); const prices = async () => JSON.stringify(ok(await owner.from("products").select("id, price, currency").order("id"))), before = await prices(), offers = JSON.stringify(ok(await owner.from("store_products").select("product_id, pricing").eq("store_id", STORE).order("product_id")));
  const currency = async () => ok(await owner.from("stores").select("currency").eq("id", STORE).single()).currency, set = (sel, v) => run(`const s=document.querySelector(${JSON.stringify(sel)});Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,"value").set.call(s,${JSON.stringify(v)});s.dispatchEvent(new Event("change",{bubbles:true}))`);
  const edit = async (country, money) => { await go("/stores", `document.body.innerText.includes("Pousse")`); await sleep(500); await run(`const h=[...document.querySelectorAll("h2,h3")].find(x=>x.textContent.trim()==="Pousse");let c=h;while(c&&![...c.querySelectorAll("button")].some(b=>b.textContent.trim()==="Modifier"))c=c.parentElement;[...c.querySelectorAll("button")].find(b=>b.textContent.trim()==="Modifier").click()`); await until(`document.querySelector("#country")`); await set("#country", country); await sleep(200); await set("#currency", money); await sleep(200); await tap("Enregistrer la boutique").catch(() => run(`document.querySelector("form button[type=submit]").click()`)); await sleep(1500); };
  await edit("Cameroon", "XAF"); const warned = await run(`return document.querySelector("form [role=alert]")?.innerText??""`); await shot("pays");
  check("changing country: a clear message first, nothing saved yet", /Aucun prix n’est converti/.test(warned) && /XAF/.test(warned) && await currency() === "XOF", warned.replace(/\s+/g, " ").slice(0, 200));
  await run(`document.querySelector("form button[type=submit]").click()`); await sleep(1800); const gone = ok(await visitor.rpc("public_shop_cards", { p_slug: "pousse" }).then((r) => (r.error ? { data: null, error: null } : r)));
  check("then: no price was converted, the products wait for theirs", await currency() === "XAF" && await prices() === before && !(Array.isArray(gone) ? gone : gone?.products ?? []).length); await go("/s/pousse"); check("and the shop shows no product at a wrong price", !/12 000|8 500/.test(await text()));
  await edit("Côte d'Ivoire", "XOF"); await run(`document.querySelector("form button[type=submit]")?.click()`); await sleep(1800);
  check("back to the first country: prices and offers are as they were", await currency() === "XOF" && await prices() === before && JSON.stringify(ok(await owner.from("store_products").select("product_id, pricing").eq("store_id", STORE).order("product_id"))) === offers);

  // Another seller, signed in on the same site.
  const tables = ["products", "product_variants", "stores", "storefronts", "store_products", "landing_pages", "orders", "order_items", "order_events", "customers", "reviews", "offer_views", "page_visits", "page_events", "sheet_connections", "sheet_jobs", "sheet_rows", "sheet_proofs", "profiles"], leaks = [], visits = [];
  let held = 0;
  for (const t of tables) { const own = (await owner.from(t).select("*").limit(50)).data?.length ?? 0; held += own; const a = await other.from(t).select("*").limit(50), b = await visitor.from(t).select("*").limit(50); if ((a.data ?? []).some((r) => JSON.stringify(r).includes(me.id))) leaks.push(t); if ((b.data ?? []).length) visits.push(t); }
  check("another seller reads nothing of this one, and a visitor reads no table", !leaks.length && !visits.length && held > 30, [...leaks, ...visits].join(", ") || `${tables.length} tables, ${held} lines of this seller`);
  await other.from("products").update({ price: 1 }).eq("owner_id", me.id); await other.from("stores").delete().eq("owner_id", me.id); await other.from("store_products").update({ pricing: {} }).eq("store_id", STORE); await other.from("landing_pages").update({ status: "draft" }).eq("owner_id", me.id);
  check("nor can they change or delete anything", await prices() === before && ok(await owner.from("stores").select("id")).length >= 3 && ok(await owner.from("landing_pages").select("status").eq("slug", "serum-routine").single()).status === "published");
  await go("/sign-in"); await signIn("merchant@test.local"); const shown = []; for (const p of ["/", "/stores", "/orders", "/customers", "/products", "/landing-pages", "/analytics", "/integrations/google-sheets", `/stores/${STORE}/shop`, `/stores/${STORE}/offers/10000000-0000-4000-8000-000000000002`, "/landing-pages/10000000-0000-4000-8000-000000000007"]) { await go(p); await sleep(900); const t = await text(); if (/Pousse|Bazar|Pêche|Sérum|Mixeur|Rouge à lèvres/.test(t)) shown.push(`${p}: ${t.match(/Pousse|Bazar|Pêche|Sérum|Mixeur|Rouge à lèvres/)[0]}`); }
  check("on no screen does the other seller see a shop, product, page or order of this one", !shown.length && them.id !== me.id, shown.join(", ") || "11 screens");
  check("no script error on any screen", !e.errors.length, e.errors.slice(0, 3).join(" | "));
} catch (x) { check("the test ran to the end", false, x.stack); await shot("arret-gardes"); } finally { e.close(); }
console.log(`${e.results.filter(Boolean).length} of ${e.results.length}`);
process.exit(e.results.every(Boolean) ? 0 : 1);
