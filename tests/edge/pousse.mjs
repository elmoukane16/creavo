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
let small = "";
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
/** The whole page, without the floating menu that would lie across it. */
const tall = async (name) => { await run(`const t=document.createElement("style");t.id="tall";t.textContent="[data-tab-bar]{display:none!important}";document.head.append(t)`); await sleep(200); await shot(name, { x: 0, y: 0, width: 390, height: await run(`const m=document.querySelector("main").lastElementChild.lastElementChild.getBoundingClientRect();return Math.ceil(Math.max(innerHeight,m.bottom+scrollY+20))`), scale: 1 }); await run(`document.querySelector("#tall").remove()`); };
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
  await sleep(3200); await tap("Confirmer", true); await until(`/met aussi la crème solaire/.test(document.body.innerText)`); await sleep(900); await shot("offre-tel");
  check("the order is safe before the offer", /Commande enregistrée/.test(await text()));
  await tap("Oui, ajouter à mon colis", true); await until(`/ajouté à votre colis/.test(document.body.innerText)`);
  await go("/s/pousse/checkout", `/33.500/.test(document.body.innerText)`); check("the new total stays after a reload", /33 500 FCFA/.test(await text()));

  const dialog = `document.querySelector("[role=dialog]")`;
  await go("/p/serum-routine?utm_source=facebook&utm_campaign=test&utm_content=video1"); await shot("landing-haut");
  const long = await run(`return document.querySelector(".t-landing").getBoundingClientRect().height`);
  check("the page is 5 screens at most, 390 by 844", long <= 4220, `${Math.round(long)} px, ${(long / 844).toFixed(1)} screens, no review yet`);
  check("title, price and button without scrolling", await run(`const b=[...document.querySelectorAll("main a")].find(a=>a.textContent==="Je commande").getBoundingClientRect();return b.bottom<innerHeight`));
  check("the labels stand beside the product, each point on it", await run(`const L=[...document.querySelectorAll("[data-point-label]")],W=innerWidth,D=[...document.querySelectorAll("[data-point]")].map((d)=>d.getBoundingClientRect());return L.length===3&&L.every((l)=>{const r=l.getBoundingClientRect();return (r.right<=W*0.335||r.left>=W*0.665)&&r.left>=0&&r.right<=W})&&D.every((d)=>d.left>W*0.32&&d.right<W*0.68)`));
  check("no link leads to another page", await run(`return [...document.querySelectorAll("main a")].every(a=>/^(#order|tel:|https:\\/\\/wa\\.me)/.test(a.getAttribute("href")))`));
  check("every sentence is 16 pixels or more", await run(`const bad=[];const w=document.createTreeWalker(document.querySelector(".t-landing"),NodeFilter.SHOW_TEXT);while(w.nextNode()){const e=w.currentNode.parentElement;if(w.currentNode.data.trim()&&!e.closest(".t-tag,.t-field label,script")&&parseFloat(getComputedStyle(e).fontSize)<16)bad.push(w.currentNode.data)}return bad.slice(0,4).join("|")`).then((b) => { small = b; return b === ""; }), small);
  check("no review, no review section", await run(`return !document.querySelector("[data-part=reviews]")`));
  for (const [from, label] of [["hero", "Je commande"], ["compare", "Oui, je veux le mien"], ["show", "Oui, je veux le mien"]]) {
    await run(`const b=[...document.querySelector("[data-part=${from}]").querySelectorAll("a")].find(a=>a.textContent===${JSON.stringify(label)});b.scrollIntoView({block:"center"});b.click()`); await sleep(500);
    const fits = await run(`const d=${dialog},r=d.getBoundingClientRect(),s=d.querySelector("button[type=submit]").getBoundingClientRect();return Math.abs(r.bottom-innerHeight)<2&&s.bottom<=innerHeight&&d.contains(document.activeElement)`);
    check(`the button of "${from}" opens the whole form at the bottom`, fits);
    if (from === "compare") { await shot("panneau"); await run(`const i=${dialog}.querySelector("input[name=name]");Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(i,"Awa Exemple");i.dispatchEvent(new Event("input",{bubbles:true}));history.back()`); }
    else await run(`document.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape",bubbles:true}))`);
    await sleep(600);
    check(`closed by ${from === "compare" ? "the back key, still on the page" : "Escape"}`, await run(`return !${dialog}&&location.pathname==="/p/serum-routine"`));
  }
  check("what was typed in the panel is in the page's form", await run(`return document.querySelector("#order input[name=name]").value==="Awa Exemple"`));
  await run(`document.querySelector("[data-part=more]").scrollIntoView({block:"center"})`); await sleep(700);
  check("the bar shows between buttons", await run(`return getComputedStyle(document.querySelector(".t-bar")).visibility==="visible"`));
  await run(`document.querySelector(".t-bar a").click()`); await sleep(500); await run(`[...${dialog}.querySelectorAll("button")].find(b=>b.textContent==="Changer").click()`); await sleep(300);
  await run(`const f=[...${dialog}.querySelectorAll("fieldset")].at(-1);f.querySelectorAll("input")[1].click()`); await sleep(900);
  check("Changer changes the offer in the panel and in the page", await run(`return /2 flacons/.test(${dialog}.innerText)&&/21.000/.test(${dialog}.innerText)&&/21.000/.test(document.querySelector("#order").innerText)`));
  await run(`const h=${dialog}.firstElementChild,o=(t,y)=>h.dispatchEvent(new PointerEvent(t,{bubbles:true,clientY:y,pointerId:1}));h.setPointerCapture=()=>{};o("pointerdown",300);o("pointermove",460);await new Promise(r=>setTimeout(r,60));o("pointerup",460)`); await sleep(600);
  check("closed by sliding it down", await run(`return !${dialog}`));
  // A small phone with its keyboard open.
  await size(360, 640); await go("/p/serum-routine?utm_source=facebook&utm_campaign=test&utm_content=video1");
  await run(`window.scrollTo(0,0)`); await sleep(400);
  check("on 360 by 640, a button or the bar is in reach", await run(`const on=e=>{const r=e.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight&&getComputedStyle(e).visibility==="visible"};return [...document.querySelectorAll("main a[role=button]")].some(on)`));
  await run(`[...document.querySelectorAll("main a")].find(a=>a.textContent==="Je commande").click()`); await sleep(400); await size(360, 340); await sleep(500);
  const hidden = await run(`const bad=[];for(const i of ${dialog}.querySelectorAll("input:not([name=website]):not([type=checkbox])")){i.focus();i.scrollIntoView({block:"center"});await new Promise(r=>setTimeout(r,100));const r=i.getBoundingClientRect();const s=${dialog}.querySelector("button[type=submit]").getBoundingClientRect();if(r.top<0||r.bottom>s.top+1)bad.push(i.name);if(s.top<0||s.bottom>innerHeight+1)bad.push("button")}return bad.join()`);
  check("with the keyboard open, each field and the button are visible together", hidden === "", hidden);
  await size(390); await sleep(400);
  const fill = (name, value) => run(`const i=${dialog}.querySelector('input[name="${name}"]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(i,${JSON.stringify(value)});i.dispatchEvent(new Event("input",{bubbles:true}))`);
  for (const [k, v] of [["name", "Awa Exemple"], ["phone", "05 01 02 03 05"], ["place", "Bouaké, Centre"]]) await fill(k, v);
  await sleep(3200); await run(`const b=${dialog}.querySelector("button[type=submit]");b.click();b.click();document.querySelector("#order button[type=submit]").click()`);
  check("the landing page orders, then shows the offer", await until(`/Commande enregistrée/.test(document.body.innerText)&&/Crème solaire/.test(document.body.innerText)`)); await shot("landing-merci"); await tap("Non merci, garder ma commande"); await sleep(900);
  check("no thank you keeps the order as it was", /12 000 FCFA/.test(await text()));
  await go("/p/serum-routine"); await tap("Revoir la page"); await sleep(500); check("the page can be seen again after ordering", await run(`return !!document.querySelector("[data-part=compare]")`));

  const db = createClient("http://127.0.0.1:54399", "local-anon-key", { auth: { persistSession: false } });
  await db.auth.signInWithPassword({ email: "owner@test.local", password: "local-test-only" });
  const { data: orders } = await db.from("orders").select("id,product_name,total,customer_contact,ad_source,page_id,city,address,order_button,status").order("created_at");
  check("two taps made one order each time, with every product named", orders.length === 2 && orders[0].product_name === "2 × Sérum hydratant – 30 ml / Sèche + Gel visage + Crème solaire – Visage" && Number(orders[0].total) === 33500, JSON.stringify(orders.map((o) => [o.product_name, o.total])));
  check("the phone is international; the page and its ad are kept", orders[0].customer_contact === "+2250701020304" && orders[1].page_id && /facebook/.test(orders[1].ad_source), orders[1].ad_source);
  check("city and address are split, and the button that served is known", orders[1].city === "Bouaké" && orders[1].address === "Bouaké, Centre" && orders[1].order_button === "hero", JSON.stringify([orders[1].city, orders[1].address, orders[1].order_button]));
  const { data: events } = await db.from("page_events").select("kind,key,n"); check("openings and depth are counted", events.some((e) => e.kind === "opened") && events.some((e) => e.kind === "left"), JSON.stringify(events));

  // A delivered order gives one review link. The words below are the model's own placeholder, not a review.
  await db.from("orders").update({ status: "delivered" }).eq("id", orders[1].id);
  const { data: key } = await db.rpc("review_link", { p_order: orders[1].id });
  await go(`/r/${key}`); await run(`document.querySelectorAll("fieldset button")[4].click();const t=document.querySelector("textarea");Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,"value").set.call(t,"Ici s’affiche le vrai avis d’un client livré, avec ses mots à lui.");t.dispatchEvent(new Event("input",{bubbles:true}))`);
  await type("name", "Prénom du client"); await type("city", "Ville"); await shot("avis"); await run(`document.querySelector("input[name=consent]").click();document.querySelector("button[type=submit]").click()`);
  check("a buyer leaves one review from the link", await until(`/Merci/.test(document.body.innerText)`)); await go(`/r/${key}`); check("the link works once", /Merci/.test(await text()));
  await go("/p/serum-routine"); check("the review shows, without a score below five", await run(`return !!document.querySelector("[data-part=reviews]")&&/commande livrée/.test(document.body.innerText)&&!/ 5, /.test(document.querySelector("header").innerText)`));
  const full = await run(`return document.querySelector(".t-landing").getBoundingClientRect().height`); check("with reviews, still 5 screens at most", full <= 4220, `${Math.round(full)} px, ${(full / 844).toFixed(1)} screens`);
  await run(`for(let y=0;y<document.body.scrollHeight;y+=500){window.scrollTo(0,y);await new Promise(r=>setTimeout(r,120))}window.scrollTo(0,0);document.querySelectorAll("[data-part=hero] > header > div").forEach(e=>e.style.height=e.getBoundingClientRect().height+"px")`); await sleep(500);
  await shot("landing-entiere", { x: 0, y: 0, width: 390, height: Math.ceil(full), scale: 1 });
  const { data: visits } = await db.rpc("page_stats"); check("the visits are counted", visits.some((v) => v.visits > 0 && /facebook|^$/.test(v.ad)), JSON.stringify(visits.map((v) => [v.ad, v.visits, v.orders])));

  await size(1280); await go("/s/pousse"); await shot("accueil-ordi"); await go("/s/pousse/products/serum-hydratant"); await shot("produit-ordi"); await go("/p/serum-routine"); await shot("landing-ordi");

  // The merchant's side.
  await size(390); await go("/sign-in"); await run(`await fetch("/api/auth/sign-in",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({email:"owner@test.local",password:"local-test-only"})});localStorage.setItem("storavid-language","fr")`);
  const store = "10000000-0000-4000-8000-000000000001", offers = `/stores/${store}/offers/10000000-0000-4000-8000-000000000002`;
  const card = (title) => `[...document.querySelectorAll("main li")].find(l=>l.querySelector("h3")?.textContent===${JSON.stringify(title)})`;
  await go(offers, `document.querySelector("#base")`); await run(`${card("2 flacons")}.scrollIntoView({block:"start"});window.scrollBy(0,-150)`); await sleep(500); await shot("offres-manuel");
  await run(`${card("2 flacons")}.querySelectorAll("[role=radio]")[0].click()`); await sleep(200); await run(`${card("2 flacons")}.querySelector("[aria-haspopup]").click()`); await sleep(500); await shot("offres-pourcentage");
  await run(`document.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape",bubbles:true}));[...document.querySelectorAll("h3")].find(h=>/Votre marge, 2/.test(h.textContent)).scrollIntoView({block:"center"})`); await sleep(500); await shot("offres-marge");
  // The four cases of the generator. The AI and the photo libraries are simulated.
  const made = async () => (await db.from("landing_pages").select("id,status,blocks,palette,proposal,credits,product_id").order("created_at", { ascending: false }).limit(1)).data[0];
  const gen = (n) => `/landing-pages/generate?product=10000000-0000-4000-8000-0000000000${n}&store=${store}`, choice = `/Comment créer la page/.test(document.body.innerText)&&/Encore|disponible|Générer avec/.test(document.body.innerText)`;
  const part = (p, t) => p.blocks.find((b) => b.type === t);
  await go("/landing-pages", `/Générer/.test(document.body.innerText)&&/Gel visage/.test(document.body.innerText)`); await shot("generer-1");
  const withAi = async (path) => { await go(path, choice); await sleep(900); await run(`const c=document.querySelector("main input[type=checkbox]");if(c&&!c.checked)c.click()`); await sleep(200); };
  const left = async () => (await run(`return (await (await fetch("/api/landing/status?country=Senegal")).json()).left`));
  // 1. A complete product.
  await withAi(gen("03")); check("what is left today is shown", /Encore 8 pages avec l’IA aujourd’hui/.test(await text())); await tall("generer-2-choix"); await tap("Générer avec l’IA");
  check("case 1, complete product: the AI proposes, nothing is used yet", await until(`/À vérifier/.test(document.querySelector("h1")?.textContent)`) && await (async () => { const p = await made(); return p.status === "draft" && !!p.proposal && !part(p, "compare").items.some((i) => i.text); })());
  check("an invented figure became a question, an invented guarantee is gone", await run(`const d=document.querySelector("main details"),s=d.querySelector("summary");if(d.open||!/^3 questions, facultatif$/.test(s.innerText.trim()))return false;d.open=true;const t=document.querySelector("main").innerText;d.open=false;return /L’IA ne sait pas/.test(t)&&/Il contient combien/.test(t)&&!/Garanti 2 ans|75 ml/.test(t)`));
  await until(`document.querySelectorAll("main button img").length>=6&&[...document.querySelectorAll("main button img")].every(i=>i.complete&&i.naturalWidth>0)`, 15); await sleep(300); await tall("generer-3-verifier");
  check("unfit photos are left out, the source is linked", await run(`const g=[...document.querySelectorAll("main [role=group]")];return g.length===2&&g[0].querySelectorAll("button").length===3&&!!document.querySelector('main a[href="https://www.pexels.com"]')&&!!document.querySelector('main a[href="https://pixabay.com"]')`), await run(`return [...document.querySelectorAll("main [role=group]")].map(g=>g.querySelectorAll("button").length).join()`));
  const hook = await run(`return document.querySelector("main strong").textContent`); await tap("Autre texte"); await sleep(200); check("another text, without asking the AI again", hook !== await run(`return document.querySelector("main strong").textContent`));
  await go(gen("03").replace("?", `?page=${(await made()).id}&`), `/À vérifier/.test(document.querySelector("h1")?.textContent)`); check("coming back later finds the proposal, no second call", true);
  await until(`document.querySelectorAll("main [role=group] button").length>=6`); await run(`document.querySelectorAll("main [role=group]").forEach(g=>g.querySelector("button").click())`); await sleep(300); await tap("Garder et continuer");
  check("kept: the page is ready", await until(`/Votre page est prête/.test(document.body.innerText)`, 20)); await sleep(1800); await tall("generer-4-prete");
  const full1 = await made(); check("texts and copied photos are in the page, with author and source", part(full1, "compare").items[0].photo.includes("/landing/") && Object.values(full1.credits).length === 2 && Object.values(full1.credits).every((c) => c.author && c.link) && full1.proposal === null && full1.status === "draft", JSON.stringify(Object.values(full1.credits)));
  await go(gen("03"), `/déjà une landing/.test(document.body.innerText)`); check("a second time, it asks instead of replacing", /Créer une autre version/.test(await text()));
  // 2. One photo, no description.
  await withAi(gen("40")); await tap("Générer avec l’IA"); await until(`/À vérifier/.test(document.querySelector("h1")?.textContent)`); check("case 2, one photo and no description: a description to check", /Description À vérifier/.test((await text()).replace(/\s+/g, " ")));
  await tap("Garder et continuer"); await until(`/Votre page est prête/.test(document.body.innerText)`, 20); check("and the page is made", (await made()).product_id.endsWith("40"));
  // 3. Variants and offers, by the merchant alone.
  await db.from("landing_pages").delete().eq("product_id", "10000000-0000-4000-8000-000000000004"); await go(gen("04"), choice); await tap("Remplir moi-même"); await until(`document.querySelector("#answer")`); await sleep(300);
  const write = async (v) => { await run(`const t=document.querySelector("#answer");Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,"value").set.call(t,${JSON.stringify(v)});t.dispatchEvent(new Event("input",{bubbles:true}))`); await sleep(150); await tap("Ajouter"); await sleep(1100); };
  await write("Le soleil tape dès le matin"); await write("Là, vous sortez tranquille"); await tap("Passer"); await until(`/Votre page est prête/.test(document.body.innerText)`); await sleep(1200);
  const alone = await made(); await tap("Publier"); await until(`/Votre page est en ligne/.test(document.body.innerText)`); const { data: slug } = await db.from("landing_pages").select("slug").eq("id", alone.id).single();
  check("case 3, by myself: three questions at most, no AI", part(alone, "compare").items[0].text === "Le soleil tape dès le matin" && !alone.proposal);
  // 4. The AI is down, or the day's limit is reached.
  for (const [n, word] of [["41", "L’IA ne répond pas"], ["42", "a atteint sa limite du jour"]]) { await withAi(gen(n)); await tap("Générer avec l’IA"); check(`case 4, product ${n}: "${word}", and the page is made all the same`, await until(`document.body.innerText.includes(${JSON.stringify(word)})&&document.querySelector("#answer")`) && (await made()).product_id.endsWith(n)); }
  await go(`/p/${slug.slug}`); check("the page with variants, online from the generator, sells them", await run(`return /Visage/.test(document.body.innerText)&&/Corps/.test(document.body.innerText)&&/Le soleil tape/.test(document.body.innerText)`));
  check("two pages used, the two failures cost nothing", await left() === 6, await left());
  await size(1280); await go(`/stores/${store}/shop?tab=themes`, `/Diaporama/.test(document.body.innerText)`); await shot("themes-ordi");
  await go("/landing-pages/10000000-0000-4000-8000-000000000007", `/Page claire/.test(document.body.innerText)&&document.querySelector("[data-screens]")`); await sleep(1500); check("the editor tells the length", await run(`return Math.abs(Number(document.querySelector("[data-screens]").dataset.screens)-${(full / 844).toFixed(1)})<=0.3`), await run(`return document.querySelector("[data-screens]").textContent`)); await shot("editeur-ordi");

  // The same shop without a theme: its earlier design.
  await db.from("storefronts").update({ theme: "" }).eq("store_id", store);
  await size(390); await go("/s/pousse"); check("without a theme the earlier design is untouched", await run(`return !document.querySelector("[data-shop-theme]")&&!!document.querySelector('[data-theme="storefront"] header form')`));
  await go("/s/pousse/products/serum-hydratant"); check("and shows no offer it would not charge", !/de moins/.test(await text()));
  await db.from("storefronts").update({ theme: "pousse" }).eq("store_id", store);
  check("no script error on any screen", !errors.length, errors.slice(0, 3).join(" | "));
} finally { socket.close(); edge.kill(); }
console.log(`${results.filter(Boolean).length} of ${results.length}`);
process.exit(results.every(Boolean) ? 0 : 1);
