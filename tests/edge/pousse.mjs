/**
 * TEST ONLY, by hand. The Pousse shop and the Routine page in the real Microsoft Edge, on a built version and the local stand-in:
 *   node tests/support/dev.mjs --no-ai --built      then      PICTURES=dir node tests/edge/pousse.mjs <folder from scripts/theme-art.mjs>
 * It orders like a buyer, checks widths, speed and the order bar, and leaves pictures of each screen.
 */
import { spawn, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createClient } from "@supabase/supabase-js";

const SITE = "http://localhost:3210", OUT = process.env.PICTURES ?? "";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [], check = (name, ok, detail = "") => { results.push(!!ok); console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail === "" ? "" : `  (${detail})`}`); };
const seed = spawnSync(process.execPath, ["tests/support/pousse-demo.mjs", process.argv[2]], { encoding: "utf8" });
if (seed.status) throw new Error(seed.stderr);
if (OUT) mkdirSync(OUT, { recursive: true });

const edge = spawn("C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", ["--headless=new", "--remote-debugging-port=9333", `--user-data-dir=${mkdtempSync(join(tmpdir(), "pousse-"))}`, "--no-first-run", "--hide-scrollbars", "about:blank"], { stdio: "ignore" });
let socket, n = 0;
const waiting = new Map(), errors = [];
for (let i = 0; !socket && i < 40; i++) { await sleep(250); try { const [tab] = (await (await fetch("http://127.0.0.1:9333/json")).json()).filter((t) => t.type === "page"); socket = new WebSocket(tab.webSocketDebuggerUrl); } catch { /* still starting */ } }
await new Promise((r) => socket.addEventListener("open", r));
socket.addEventListener("message", (m) => { const d = JSON.parse(m.data); if (d.id) { waiting.get(d.id)?.(d.result ?? d.error); waiting.delete(d.id); } else if (d.method === "Runtime.exceptionThrown") errors.push(d.params.exceptionDetails.exception?.description?.split("\n")[0] ?? d.params.exceptionDetails.text); });
const send = (method, params = {}) => new Promise((r) => { waiting.set(++n, r); socket.send(JSON.stringify({ id: n, method, params })); });
const run = async (code) => { const r = await send("Runtime.evaluate", { expression: `(async()=>{${code}})()`, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description); return r.result.value; };
const until = async (test, seconds = 12) => { for (let i = 0; i < seconds * 5; i++) { if (await run(`return !!(${test})`).catch(() => false)) return true; await sleep(200); } return false; };
const size = (width, height = width < 800 ? 844 : 800) => send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: width < 800 ? 2 : 1.5, mobile: width < 800 });
const go = async (path, ready = "document.readyState==='complete'") => { await send("Page.navigate", { url: SITE + path }); await sleep(300); await until(ready); await sleep(700); };
const shot = async (name, full = 0) => { if (!OUT) return; const { data } = await send("Page.captureScreenshot", { format: "png", ...(full && { captureBeyondViewport: true, clip: full }) }); writeFileSync(join(OUT, `${name}.png`), Buffer.from(data, "base64")); };
const type = (name, value) => run(`const i=document.querySelector('input[name="${name}"]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(i,${JSON.stringify(value)});i.dispatchEvent(new Event("input",{bubbles:true}))`);
const tap = (text, twice = false) => run(`const b=[...document.querySelectorAll("button,a")].find(x=>x.textContent.trim()===${JSON.stringify(text)}&&x.offsetParent);b.click();${twice ? "b.click();" : ""}`);
const text = () => run(`return document.querySelector("main").innerText.replace(/[\\u00a0\\u202f]/g," ")`);

try {
  await send("Page.enable"); await send("Runtime.enable"); await send("Network.enable");
  const pages = ["/s/pousse", "/s/pousse/products", "/s/pousse/products/serum-hydratant", "/s/pousse/cart", "/s/pousse/saved", "/s/pousse/info", "/p/serum-routine"];
  const wide = [];
  for (const width of [320, 375, 430, 1280]) { await size(width); for (const p of pages) { await go(p); if (await run(`return document.documentElement.scrollWidth>innerWidth`)) wide.push(`${p} at ${width}`); } }
  check("no page is wider than its screen at 320, 375, 430 and 1280", !wide.length, wide.join(", "));

  // Slow 4G: 1.6 Mbit/s, 150 ms. Nothing kept from before.
  await size(390);
  for (const [p, most] of [["/s/pousse", 2500], ["/p/serum-routine", 2000]]) {
    await send("Network.clearBrowserCache"); await send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: 200_000, uploadThroughput: 93_000 });
    await go(p); await sleep(2500);
    const ms = await run(`return Math.round(await new Promise(r=>new PerformanceObserver(l=>r(l.getEntries().at(-1).startTime)).observe({type:"largest-contentful-paint",buffered:true})))`);
    check(`${p} is visible in time on a slow 4G`, ms < most, `${ms} ms, at most ${most}`);
  }
  await send("Network.emulateNetworkConditions", { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });

  await go("/s/pousse"); await shot("accueil-tel"); await run("window.scrollTo(0,560)"); await sleep(500); await shot("accueil-tel-2");
  await go("/s/pousse/products/serum-hydratant"); await shot("produit-tel");
  await run(`document.querySelectorAll("fieldset")[2].querySelectorAll("input")[1].click();window.scrollTo(0,430)`); await sleep(600); await shot("produit-tel-2");
  check("the bar follows the offer", /2 flacons\s+21 000 FCFA/.test(await text()));
  await tap("Commander"); await until(`location.pathname.endsWith("checkout")&&document.querySelector("form input[name=name]")`); await sleep(900);
  check("the add-on is not ticked", await run(`return !document.querySelector("main form input[type=checkbox]").checked`));
  await run(`document.querySelector("main form input[type=checkbox]").click()`); await sleep(900); await shot("commande-tel");
  check("the total adds the extra", /27 500 FCFA/.test(await text()));
  const covered = await run(`const bad=[];for(const i of document.querySelectorAll("form input:not([name=website]):not([type=checkbox])")){i.focus();i.scrollIntoView({block:"nearest"});await new Promise(r=>setTimeout(r,80));if(i.getBoundingClientRect().bottom>document.querySelector(".t-bar").getBoundingClientRect().top+2)bad.push(i.name)}return bad.join()`);
  check("the bar never covers a field being filled", covered === "", covered);
  for (const [k, v] of [["name", "Awa Exemple"], ["phone", "07 01 02 03 04"], ["city", "Abidjan"], ["address", "Cocody, rue 12"]]) await type(k, v);
  await sleep(3200); await tap("Confirmer", true); await until(`/Crème solaire, en plus/.test(document.body.innerText)`); await sleep(900); await shot("offre-tel");
  check("the order is safe before the offer", /Commande enregistrée/.test(await text()));
  await tap("Oui, ajouter à mon colis", true); await until(`/ajouté à votre colis/.test(document.body.innerText)`);
  await go("/s/pousse/checkout", `/33.500/.test(document.body.innerText)`); check("the new total stays after a reload", /33 500 FCFA/.test(await text()));

  await go("/p/serum-routine?utm_source=facebook&utm_campaign=test&utm_content=video1"); await shot("routine-tel");
  check("title, price and button without scrolling", await run(`const b=[...document.querySelectorAll("main a")].find(a=>a.textContent==="Je commande").getBoundingClientRect();return b.bottom<document.querySelector(".t-bar").getBoundingClientRect().top`));
  check("no link leads to another page", await run(`return [...document.querySelectorAll("main a")].every(a=>/^(#order|tel:|https:\\/\\/wa\\.me)/.test(a.getAttribute("href")))`));
  await run(`[...document.querySelectorAll("fieldset")].at(-1).querySelectorAll("input")[1].click();window.scrollTo(0,800)`); await sleep(700); await shot("routine-tel-2");
  await run(`document.querySelector("#order").scrollIntoView()`); await sleep(700); await shot("routine-tel-3");
  check("the bar steps aside for the form", await run(`return getComputedStyle(document.querySelector(".t-bar")).visibility==="hidden"`));
  for (const [k, v] of [["name", "Awa Exemple"], ["phone", "05 01 02 03 05"], ["city", "Bouaké"], ["address", "Centre"]]) await type(k, v);
  await sleep(3000); await tap("Commander maintenant", true); check("the landing page orders, then shows the offer", await until(`/Commande enregistrée/.test(document.body.innerText)&&/Crème solaire/.test(document.body.innerText)`)); await tap("Non merci, garder ma commande"); await sleep(900);
  check("no thank you keeps the order as it was", /21 000 FCFA/.test(await text()));

  const db = createClient("http://127.0.0.1:54399", "local-anon-key", { auth: { persistSession: false } });
  await db.auth.signInWithPassword({ email: "owner@test.local", password: "local-test-only" });
  const { data: orders } = await db.from("orders").select("product_name,total,customer_contact,ad_source,page_id").order("created_at");
  check("two taps made one order each time, with every product named", orders.length === 2 && orders[0].product_name === "2 × Sérum hydratant – 30 ml / Sèche + Gel visage + Crème solaire – Visage" && Number(orders[0].total) === 33500, JSON.stringify(orders.map((o) => [o.product_name, o.total])));
  check("the phone is international; the page and its ad are kept", orders[0].customer_contact === "+2250701020304" && orders[1].page_id && /facebook/.test(orders[1].ad_source), orders[1].ad_source);
  const { data: visits } = await db.rpc("page_stats"); check("the visits are counted", visits.some((v) => v.visits > 0 && /facebook|^$/.test(v.ad)), JSON.stringify(visits.map((v) => [v.ad, v.visits, v.orders])));

  await size(1280); await go("/s/pousse"); await shot("accueil-ordi"); await go("/s/pousse/products/serum-hydratant"); await shot("produit-ordi"); await go("/p/serum-routine"); await shot("routine-ordi");

  // The merchant's side.
  await size(390); await go("/sign-in"); await run(`await fetch("/api/auth/sign-in",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({email:"owner@test.local",password:"local-test-only"})});localStorage.setItem("storavid-language","fr")`);
  const store = "10000000-0000-4000-8000-000000000001", offers = `/stores/${store}/offers/10000000-0000-4000-8000-000000000002`;
  const card = (title) => `[...document.querySelectorAll("main li")].find(l=>l.querySelector("h3")?.textContent===${JSON.stringify(title)})`;
  await go(offers, `document.querySelector("#base")`); await run(`${card("2 flacons")}.scrollIntoView({block:"start"});window.scrollBy(0,-150)`); await sleep(500); await shot("offres-manuel");
  await run(`${card("2 flacons")}.querySelectorAll("[role=radio]")[0].click()`); await sleep(200); await run(`${card("2 flacons")}.querySelector("[aria-haspopup]").click()`); await sleep(500); await shot("offres-pourcentage");
  await run(`document.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape",bubbles:true}));[...document.querySelectorAll("h3")].find(h=>/Votre marge, 2/.test(h.textContent)).scrollIntoView({block:"center"})`); await sleep(500); await shot("offres-marge");
  await size(1280); await go(`/stores/${store}/shop?tab=themes`, `/Diaporama/.test(document.body.innerText)`); await shot("themes-ordi");
  await go("/landing-pages/10000000-0000-4000-8000-000000000007", `/Accroche/.test(document.body.innerText)&&/peau douce/.test(document.body.innerText)`); await sleep(1500); await shot("editeur-ordi");

  // The same shop without a theme: its earlier design.
  await db.from("storefronts").update({ theme: "" }).eq("store_id", store);
  await size(390); await go("/s/pousse"); check("without a theme the earlier design is untouched", await run(`return !document.querySelector("[data-shop-theme]")&&!!document.querySelector('[data-theme="storefront"] header form')`));
  await go("/s/pousse/products/serum-hydratant"); check("and shows no offer it would not charge", !/de moins/.test(await text()));
  await db.from("storefronts").update({ theme: "pousse" }).eq("store_id", store);
  check("no script error on any screen", !errors.length, errors.slice(0, 3).join(" | "));
} finally { socket.close(); edge.kill(); }
console.log(`${results.filter(Boolean).length} of ${results.length}`);
process.exit(results.every(Boolean) ? 0 : 1);
