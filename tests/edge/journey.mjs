/**
 * TEST ONLY. The whole path of a merchant and a buyer, by tapping the real screens in Microsoft Edge at phone size:
 *   NEW=dir node tests/edge/journey.mjs      (dir holds a built version, see start.mjs)
 */
import { writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { ORIGIN, Phone, sleep, startVersion, startWorld, stop, world } from "./bench.mjs";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));
const DB = "http://127.0.0.1:54397", KEY = "local-anon-key";
const results = [];
const check = (name, ok, detail = "") => { results.push(ok); console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`); };
let phone;

/** Small tools inside the page: find what a person would read, then type or tap. */
const TOOLS = `window.T={
 see:e=>e.getClientRects().length>0&&getComputedStyle(e).visibility!=="hidden",
 field:l=>{if(typeof l==="string")return document.getElementById(l);const b=[...document.querySelectorAll("label")].filter(x=>T.see(x)&&l.test(x.textContent));for(const x of b){const e=x.control||x.querySelector("input,select,textarea")||document.getElementById(x.htmlFor);if(e)return e}return [...document.querySelectorAll("input,select,textarea")].find(e=>T.see(e)&&(l.test(e.ariaLabel||"")||l.test(e.name)))},
 set:(l,v)=>{const e=T.field(l);if(!e)return "no field "+l;const P=e.tagName==="SELECT"?HTMLSelectElement:e.tagName==="TEXTAREA"?HTMLTextAreaElement:HTMLInputElement;let val=v;if(e.tagName==="SELECT"){const o=[...e.options].find(o=>o.value===v||o.textContent.includes(v));if(!o)return "no choice "+v+" in "+[...e.options].slice(0,6).map(o=>o.textContent);val=o.value}
  Object.getOwnPropertyDescriptor(P.prototype,"value").set.call(e,val);e.dispatchEvent(new Event("input",{bubbles:true}));e.dispatchEvent(new Event("change",{bubbles:true}));return "ok"},
 tap:t=>{const b=[...document.querySelectorAll("button,a")].filter(e=>T.see(e)&&!e.disabled&&t.test(((e.ariaLabel||"")+" "+e.textContent).trim()));const e=b.at(-1);if(!e)return "nothing to tap "+t;e.scrollIntoView({block:"center"});e.click();return "ok"},
 text:()=>document.body.innerText.replace(/\\u202f|\\u00a0/g," ")};`;
const page = (code, ms) => phone.run(`(()=>{${TOOLS}return (${code})})()`, ms);
const must = async (code) => { const r = await page(code); if (r !== "ok") throw new Error(`${r} — on ${await phone.run("location.pathname")}: ${(await page("T.text()"))?.slice(0, 400)}`); await sleep(350); };
const set = (label, value) => must(`T.set(${label},${JSON.stringify(value)})`);
const tap = (text) => must(`T.tap(${text})`);
const see = async (what, seconds = 8) => { for (let i = 0; i < seconds * 5; i++) { if (await page(`${what}.test(T.text())`)) return true; await sleep(200); } return false; };
const go = async (path) => { await phone.launch(path); await phone.watch(8, ["page", "sign in"]); await sleep(900); };
/** The page must not be wider than the screen. */
const fits = () => phone.run("document.documentElement.scrollWidth<=innerWidth");

/** A small real photo. */
const photo = join(tmpdir(), "storavid-photo.png");
writeFileSync(photo, Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAYAAACNMs+9AAAAFUlEQVR42mNk+M9Qz0AEYBxVSF+FABJADveWkH6oAAAAAElFTkSuQmCC", "base64"));

async function createAccount(name, email, password) {
  await phone.launch("/sign-up"); await see("/./"); await sleep(1500);
  await set("/^(Nom|Name)/", name); await set("/mail/i", email); await set("/passe|Password/i", password);
  await tap("/^(Créer un compte|Create account)$/");
  check(`${name}: account created, email to confirm`, await see("/bo[iî]te|inbox/i"));
  await go("/orders");
  check(`${name}: nothing opens before the email is confirmed`, (await phone.run("location.pathname")) === "/sign-in");
  await fetch(`${DB}/test/confirm?email=${encodeURIComponent(email)}`);
  await set("/mail/i", email); await set("/passe|Password/i", password); await tap("/^(Continuer avec|Continue with)/");
  check(`${name}: signed in, empty dashboard`, await see("/Pas encore de commandes|No orders yet/", 12));
}

async function addProduct({ name, country, price }) {
  await go("/products/new");
  const { root } = await phone.send("DOM.getDocument", {}, phone.session);
  const { nodeId } = await phone.send("DOM.querySelector", { nodeId: root.nodeId, selector: "main input[type=file]" }, phone.session);
  await phone.send("DOM.setFileInputFiles", { files: [photo], nodeId }, phone.session);
  await sleep(1200);
  await tap("/^(Continuer|Continue)/"); await set('"name"', name); await set('"description"', "Produit de test, robuste et léger."); await page(`T.set("category",document.getElementById("category").options[1].value)`);
  await set('"targetCountry"', country); await sleep(300);
  const currency = await page(`T.field("currency").value`);
  await set('"price"', String(price)); await tap("/^(Continuer|Continue)/"); await sleep(400);
  await set('"targetLanguage"', "Français"); await set('"targetAudience"', "Familles"); await page(`T.set("marketingTone",document.getElementById("marketingTone").options[1].value)`);
  await tap("/^(Continuer|Continue)/"); await sleep(600);
  const summary = await page("T.text()"); await set('"status"', "active"); await phone.picture(`produit-${currency}`);
  const before = await page(`[...document.querySelectorAll("main button")].filter(T.see).map(b=>b.textContent.trim()).join(" / ")`);
  await page(`document.querySelector("main form button[type=submit], main button[type=submit]").click()`); await sleep(3000);
  if (await phone.run('location.pathname==="/products/new"')) throw new Error(`the product was not saved; buttons: ${before}; ${(await page("T.text()")).slice(-500)}`);
  return { currency, summary };
}

const ask = (who, method, path, body) => fetch(`${DB}/rest/v1/${path}`, { method, headers: { apikey: KEY, authorization: `Bearer ${token(who)}`, "content-type": "application/json", prefer: "return=representation" }, body: body && JSON.stringify(body) }).then(async (r) => ({ status: r.status, rows: await r.json().catch(() => []) }));
const token = (c) => JSON.parse(Buffer.from(c.filter((x) => /auth-token(\.\d+)?$/.test(x.name)).sort((x, y) => x.name.localeCompare(y.name)).map((x) => x.value).join("").replace("base64-", ""), "base64url").toString()).access_token;

try {
  await startWorld();
  world.app = await startVersion(process.env.NEW, 3212, ROOT);
  phone = await Phone.start();
  console.log(`${phone.version}, screen 390 × 844\n`);

  await createAccount("Fatou", "fatou@test.local", "mot-de-passe-1");
  const a = await addProduct({ name: "Lampe solaire", country: "Senegal", price: 12500 });
  await go("/products");
  check("product saved with its price in XOF", await see("/Lampe solaire/") && await see("/12 500 XOF/"), a.currency);
  await phone.picture("parcours-1-produit");

  await go("/stores"); await tap("/Ajouter une boutique|Add store/"); await sleep(700);
  await set('"name"', "Boutique Fatou"); await page(`T.set("country","Senegal")`); await sleep(300);
  check("store: the currency follows the country", (await page(`T.field("currency").value`)) === "XOF");
  await tap("/^(Enregistrer la boutique|Save store)$/"); check("store created", await see("/Boutique Fatou/"));

  await go("/landing-pages"); await tap("/Nouvelle page|New page/"); await sleep(2500);
  await set("/^(Sous-titre|Subtitle)/", "Éclaire 12 heures"); check("second field is “Sous-titre”, and only one “Titre”", (await page(`[...document.querySelectorAll("label")].filter(l=>/^Titre$/.test(l.textContent.trim())).length`)) === 1);
  const slug = await page(`T.field(/Adresse de la page|Page address/).value`);
  await page(`T.set("store","Boutique Fatou")`);
  await tap("/^(Enregistrer|Save)$/"); await sleep(1200); await tap("/^(Publier|Publish)$/");
  const live = await see("/Publié/"); check("sales page published", live, `/p/${slug}`);
  if (!live) throw new Error(`not published: ${(await page(`[...document.querySelectorAll("[role=alert],[role=status]")].map(e=>e.textContent).join(" / ")`))} | ${(await page(`[...document.querySelectorAll("main button")].filter(T.see).map(b=>b.textContent.trim()+(b.disabled?" (off)":"")).join(" / ")`))}`);

  // The buyer: another person, with no account.
  const cookies = (await phone.send("Network.getAllCookies", {}, phone.session)).cookies;
  const signedOut = () => phone.send("Network.clearBrowserCookies", {}, phone.session);
  const signedIn = (c) => phone.send("Network.setCookies", { cookies: c }, phone.session);
  await signedOut(); await phone.launch(`/p/${slug}`); await see("/Commander/"); await sleep(1500);
  check("buyer sees the product, its price and a light page", await see("/12 500 FCFA/") && (await phone.run("getComputedStyle(document.body).backgroundColor")) === "rgb(255, 255, 255)");
  await phone.picture("parcours-2-acheteur");
  await phone.run("window.scrollTo(0,1e6)"); await sleep(700);
  check("“Commander” bar covers no text at the end", await phone.run(`(()=>{const bar=[...document.querySelectorAll("a[href='#order']")].at(-1).parentElement,b=bar.getBoundingClientRect(),shown=getComputedStyle(bar).visibility!=="hidden";const last=[...document.querySelectorAll("#order p,#order button,#order label")].filter(e=>e.getClientRects().length).at(-1).getBoundingClientRect();return !shown||last.bottom<=b.top+1})()`));
  await set("/^(Nom complet|Full name|Nom)/", "Awa Diop"); await set("/téléphone|phone/i", "77 123 45 67"); await set("/^(Ville|City)/", "Dakar"); await set("/^(Adresse|Delivery address|Address)/", "Rue 10, Médina");
  await sleep(3500); await tap("/Confirmer ma commande|Confirm/");
  check("order accepted, buyer sees the thank-you", await see("/Merci|reçue|Thank/i", 10)); await phone.picture("parcours-3-merci");

  await signedIn(cookies); await go("/orders");
  check("order arrives for the merchant", await see("/Awa Diop/", 10) && await see("/12 500 XOF/")); await phone.picture("parcours-4-commande");
  await tap("/Awa Diop/"); await sleep(900);
  const mine = async () => (await phone.send("Network.getAllCookies", {}, phone.session)).cookies;
  const record = async () => (await ask(await mine(), "GET", "orders?select=status,payment,total,currency")).rows[0];
  const is = (r, status, payment) => r?.status === status && r.payment === payment && Number(r.total) === 12500 && r.currency === "XOF";
  check("the stored order is waiting, unpaid, 12 500 XOF", is(await record(), "pending", "unpaid"));
  await tap("/^(Confirmée|Confirmed)$/"); await sleep(1500); check("confirmed after the call", is(await record(), "confirmed", "unpaid"), JSON.stringify(await record()));
  for (const [s, name] of [["shipped", "expédiée"], ["delivered", "livrée"]]) {
    await go("/orders"); await tap("/Awa Diop/"); await sleep(900); await set('"detail-status"', s); await sleep(300);
    const button = await page(`[...document.querySelectorAll("button")].filter(T.see).map(b=>b.textContent).find(t=>/^(Passer|Change)/.test(t))`);
    await tap("/^(Passer|Change) /"); await sleep(1500);
    const r = await record(); check(`${name}`, r?.status === s, `${button} → ${r?.status}, ${r?.payment}`);
  }
  if ((await record()).payment !== "paid") { await go("/orders"); await tap("/Awa Diop/"); await sleep(900); await tap("/Modifier la commande|Edit order/"); await sleep(700); await page(`T.set("payment","paid")`); await tap("/^(Enregistrer la commande|Save order)$/"); await sleep(1500); }
  check("money received", is(await record(), "delivered", "paid"));
  await go("/analytics"); await phone.picture("parcours-5-statistiques");
  const card = (title) => page(`(()=>{const t=[...document.querySelectorAll("main dt,main p,main span")].find(e=>${title}.test(e.textContent.trim()));return (t?.parentElement?.innerText||"").replace(/\\s+/g," ")})()`);
  const figures = { orders: await card("/^(Commandes|Orders)$/"), sales: await card("/^(Ventes|Sales)$/"), received: await card("/^(Argent reçu|Money received)$/"), delivery: await card("/^(Taux de livraison|Delivery rate)$/") };
  check("statistics: 1 order, 12 500 XOF sold and received, 100 % delivered", /Commandes 1 /.test(figures.orders + " ") && /12 500 XOF/.test(figures.sales) && /12 500 XOF/.test(figures.received) && /100 ?%/.test(figures.delivery), Object.values(figures).join(" | "));
  // The same product sold by phone, typed by hand with its name only.
  const typed = await fetch(`${DB}/rest/v1/orders`, { method: "POST", headers: { apikey: KEY, authorization: `Bearer ${token((await phone.send("Network.getAllCookies", {}, phone.session)).cookies)}`, "content-type": "application/json", prefer: "return=representation" }, body: JSON.stringify({ reference: "TEL-1", customer_name: "Awa Diop", customer_contact: "77 123 45 67", product_name: "lampe solaire", items: 1, total: 12500, currency: "XOF", status: "pending", payment: "unpaid" }) });
  await go("/analytics"); const listed = await phone.run(`[...document.querySelectorAll("main tr")].map(r=>r.innerText.replace(/\\s+/g," ").trim()).filter(t=>/lampe solaire/i.test(t))`);
  check("statistics: the product is listed once, with the order typed by hand", typed.ok && listed.length === 1 && /Commandes 2 Articles 2 Livrée 1 /.test(listed[0]), listed.join(" || ") || String(typed.status));
  await phone.picture("parcours-5-statistiques");
  await go("/customers"); check("the buyer is now a customer", await see("/Awa Diop/"));
  const fatou = (await phone.send("Network.getAllCookies", {}, phone.session)).cookies;

  console.log("\nSecond merchant, selling in Chad");
  await signedOut();
  await createAccount("Brahim", "brahim@test.local", "mot-de-passe-2");
  const b = await addProduct({ name: "Chargeur rapide", country: "Chad", price: 9000 });
  await go("/products"); check("price in XAF, not XOF", await see("/9 000 XAF/"), b.currency);
  for (const path of ["/", "/products", "/orders", "/customers", "/landing-pages", "/analytics", "/stores", "/media", "/research"]) {
    await go(path); await sleep(700); const t = await page("T.text()");
    check(`Brahim sees nothing of Fatou on ${path}`, !/Lampe solaire|Awa Diop|12 500|Fatou/.test(t));
  }
  const brahim = (await phone.send("Network.getAllCookies", {}, phone.session)).cookies;
  let leaks = 0, tried = 0;
  for (const table of ["products", "orders", "landing_pages", "customers", "stores", "storefronts", "store_products", "order_items", "order_events", "customer_notes", "product_research", "research_sources", "media_files", "product_variants", "generated_assets"]) {
    const mine = await ask(fatou, "GET", `${table}?select=*`), rows = Array.isArray(mine.rows) ? mine.rows : [];
    const other = await ask(brahim, "GET", `${table}?select=*`), seen = JSON.stringify(other.rows);
    for (const row of rows) { const id = row.id ?? row.store_id; if (!id) continue; tried++; if (seen.includes(String(id))) leaks++; }
    if (rows[0]?.id) { for (const m of ["PATCH", "DELETE"]) { tried++; const r = await ask(brahim, m, `${table}?id=eq.${rows[0].id}`, m === "PATCH" ? { updated_at: new Date().toISOString() } : undefined); if (Array.isArray(r.rows) && r.rows.length) leaks++; } }
    const after = await ask(fatou, "GET", `${table}?select=*`); if ((after.rows.length ?? 0) !== (mine.rows.length ?? 0)) leaks++;
  }
  check("asking the database directly with the other account: read, change, delete", leaks === 0, `${tried} attempts, ${leaks} succeeded`);
  const id = (await ask(fatou, "GET", "products?select=id")).rows[0].id; await go(`/products/${id}`);
  check("opening Fatou's product by its address shows nothing", !/Lampe solaire/.test(await page("T.text()")));

  console.log("\nHidden tools and screen sizes");
  for (const path of ["/launch", "/ugc-studio", "/video-studio", "/image-studio", "/copywriter", "/product-description", "/billing", "/owner"]) { await go(path); check(`${path} says “Bientôt disponible”`, await see("/Bientôt disponible/", 4)); }
  await signedIn(fatou);
  const wide = [];
  for (const width of [320, 375, 430]) for (const path of ["/", "/products", "/products/new", `/products/${id}`, "/orders", "/customers", "/stores", "/landing-pages", "/analytics", "/research", "/media", "/settings", `/p/${slug}`]) {
    await phone.launch(path); await phone.send("Emulation.setDeviceMetricsOverride", { width, height: 800, deviceScaleFactor: 1, mobile: true }, phone.session);
    await phone.watch(5, ["page"]); await sleep(600);
    const out = await phone.run(`(()=>{const W=innerWidth,bad=[...document.querySelectorAll("main *")].filter(e=>{const r=e.getBoundingClientRect();if(!r.width||r.right<=W+1)return false;for(let p=e.parentElement;p;p=p.parentElement)if(/auto|scroll|hidden|clip/.test(getComputedStyle(p).overflowX))return false;return true});return document.documentElement.scrollWidth>W||bad.length?path(bad[0]):"";function path(e){return e?e.tagName+" "+(e.textContent||"").slice(0,24):"page"}})()`);
    if (out) wide.push(`${width} ${path}: ${out}`);
  }
  check("no overflow at 320, 375 and 430 px, 13 pages", wide.length === 0, wide.join("; "));
} catch (e) { results.push(false); console.log("STOPPED", e.message); await phone?.picture("arret"); } finally {
  const bad = results.filter((r) => !r).length;
  console.log(`\n${results.length - bad} of ${results.length} passed`);
  await stop(); process.exit(bad ? 1 : 0);
}
