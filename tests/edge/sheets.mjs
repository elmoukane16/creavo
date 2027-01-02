/**
 * TEST ONLY. Google Sheets by tapping the real screens in Microsoft Edge, with two merchants, three stores and three Sheets:
 *   NEW=dir PICTURES=dir node tests/edge/sheets.mjs      (dir holds a built version, see start.mjs)
 * Google is the stand-in in tests/support; the real one is never reached.
 */
import { fileURLToPath, pathToFileURL } from "node:url";
import { carryCalls, newTab, startGoogle } from "../support/google-stand-in.ts";
import { MERCHANT, OWNER } from "../support/local-supabase.ts";
import { hands } from "./hands.mjs";
import { Phone, sleep, startVersion, startWorld, stop, world } from "./bench.mjs";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));
const results = [];
const check = (name, ok, detail = "") => { results.push(ok); console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`); };
let phone;
const { page, must, tap, put, button, windows, language, shows } = hands(() => phone);
const until = async (test, seconds = 15) => { for (let i = 0; i < seconds * 5; i++) { if (await test()) return true; await sleep(200); } return false; };
const size = (width, height) => phone.send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: width < 800 }, phone.session);
const go = async (path) => { await phone.launch(path); await phone.watch(8, ["page", "sign in"]); await sleep(900); };
const sid = (n) => `sheet-${n}-`.padEnd(44, "x"), link = (n) => `https://docs.google.com/spreadsheets/d/${sid(n)}/edit#gid=0`;

try {
  const supabase = await startWorld(), db = supabase.db, google = await startGoogle();
  Object.assign(process.env, { GOOGLE_STAND_IN: google.url, GOOGLE_SERVICE_ACCOUNT_JSON: google.key, NODE_OPTIONS: `--import ${pathToFileURL(fileURLToPath(new URL("../support/google-fetch.mjs", import.meta.url))).href}` });
  world.app = await startVersion(process.env.NEW, 3213, ROOT); delete process.env.NODE_OPTIONS;
  await carryCalls(db, () => "http://127.0.0.1:3213");
  for (const [n, title, tabs] of [["dakar", "Commandes Dakar 2027", [newTab(0, "Feuille 1"), newTab(1, "Livraisons")]], ["abidjan", "Commandes Abidjan", [newTab(0, "Feuille 1")]], ["awa", "Ventes Awa", [newTab(0, "Feuille 1")]]]) google.sheets.set(sid(n), { title, access: "editor", tabs });
  const stores = {};
  for (const [owner, name] of [[OWNER.id, "Boutique Dakar"], [OWNER.id, "Boutique Abidjan"], [MERCHANT.id, "Boutique Awa"]]) stores[name] = (await db.query("insert into stores (owner_id, name, currency) values ($1, $2, 'XOF') returning id", [owner, name])).rows[0].id;
  let n = 0;
  const order = async (owner, name) => { const ref = `SF-${1000 + ++n}`; await db.query("insert into orders (owner_id, store_id, reference, customer_name, customer_contact, city, address, product_name, items, total, currency, source) values ($1,$2,$3,'Awa Diop','+221 77 123 45 67','Dakar','Rue 10','Lampe solaire',1,12500,'XOF','checkout')", [owner, stores[name], ref]); return ref; };
  const old = [await order(OWNER.id, "Boutique Dakar"), await order(OWNER.id, "Boutique Dakar")];
  const sheet = (s, tab = 0) => google.sheets.get(sid(s)).tabs[tab].cells, place = (s, tab, title) => sheet(s, tab)[0]?.indexOf(title) ?? -1, numbers = (s, tab) => sheet(s, tab).slice(1).map((r) => r?.[place(s, tab, "Order ID")]).filter(Boolean), cell = (s, tab, ref, title) => sheet(s, tab).find((r) => r?.includes(ref))?.[place(s, tab, title)];
  const paste = async (s) => { const c = await until(() => page(`/STORAVID-[0-9A-F]{12}/.test([...document.querySelectorAll("[role=dialog] input")].map(i=>i.value).join())`)); if (!c) throw new Error("no code shown"); const code = await page(`[...document.querySelectorAll("[role=dialog] input")].map(i=>i.value).find(v=>/^STORAVID-/.test(v))`); (sheet(s)[7] ??= [])[3] = code; };

  phone = await Phone.start(); console.log(phone.version);
  const french = () => phone.run(`localStorage.setItem("storavid-language","fr")`), signIn = async (email) => { await phone.send("Network.clearBrowserCookies", {}, phone.session); await phone.launch("/sign-in"); await sleep(1200); await phone.run(`fetch("/api/auth/sign-in",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({email:"${email}",password:"local-test-only"})}).then(r=>r.status)`, 8000); await french(); };
  const both = async (name) => { await phone.picture(`${name}-telephone`); await size(1440, 900); await sleep(500); await phone.picture(`${name}-ordinateur`); await size(390, 844); await sleep(300); };

  await signIn(OWNER.email); await go("/integrations/google-sheets");
  check("empty page, in French", await shows("/Aucun Google Sheet connecté/")); await both("1-vide");
  await go("/stores"); await tap("/Connecter un Google Sheet/", "/Boutique Dakar/");
  check("the shortcut opens the steps with the store already chosen", await shows("/Quelle boutique envoie/") && (await until(() => page(`document.getElementById("sheet-store").selectedOptions[0].text==="Boutique Dakar"`))));
  await both("2-etape-boutique"); await tap("/^Continuer$/");
  check("the STORAVID address is shown, with a copy button", await until(() => page(`[...document.querySelectorAll("[role=dialog] input")].some(i=>/gserviceaccount/.test(i.value))`)) && await shows("/Copier l’adresse/")); await both("3-etape-partage");
  await tap("/C’est partagé/"); await put("sheet-link", "https://example.com/x"); await tap("/^Continuer$/"); check("a wrong link is explained", await shows("/pas un lien Google Sheets/"));
  await put("sheet-link", link("dakar")); await tap("/^Continuer$/"); await shows("/Pour prouver/"); await both("4-etape-code");
  await tap("/Vérifier le code/"); check("without the code: explained, and the Sheet's name is not told", await shows("/Le code n’a pas été trouvé/") && !(await page("/Commandes Dakar/.test(text())")));
  // The iPhone's case: the app goes to the background to paste the code, is closed by the phone, and is opened again by its icon.
  const shown = () => page(`JSON.stringify([...document.querySelectorAll("[role=dialog] input,[role=dialog] select")].map(i=>i.value))`), leftWith = await shown();
  await phone.run(`window.dispatchEvent(new Event("pagehide"))`); await phone.launch("/"); await sleep(1500);
  check("closed by the phone, then opened by its icon: same step, same link, same code", await until(async () => (await shown()) === leftWith && leftWith.includes("STORAVID-")) && (await phone.run("location.pathname")) === "/integrations/google-sheets"); await both("4b-retour-iphone");
  await phone.run("location.reload()"); await sleep(1500); check("also after the page is simply loaded again", await until(async () => (await shown()) === leftWith));
  await tap("/Retour/"); await tap("/Retour/"); check("and the chosen store is still there", await page(`document.getElementById("sheet-store").selectedOptions[0].text==="Boutique Dakar"`)); await tap("/^Continuer$/"); await tap("/C’est partagé/");
  await signIn(MERCHANT.email); await go("/integrations/google-sheets"); await shows("/Aucun Google Sheet connecté/"); await sleep(800);
  check("another account on the same phone does not get that window", !(await page(`!!document.querySelector("[role=dialog]")`)));
  await signIn(OWNER.email); await go("/stores"); await tap("/Connecter un Google Sheet/", "/Boutique Dakar/"); await tap("/^Continuer$/"); await tap("/C’est partagé/"); await put("sheet-link", link("dakar")); await tap("/^Continuer$/"); await shows("/Pour prouver/"); check("starting again gives the same code", (await shown()) === leftWith);
  await paste("dakar"); await tap("/Vérifier le code/"); check("with the code: the Sheet and its tabs", await shows("/Sheet trouvé/")); await both("5-etape-onglet");
  await put("sheet-tab", "Livraisons"); await tap("/^Continuer$/");
  const chosen = () => page(`[...document.querySelectorAll("[data-column]")].map(e=>e.dataset.column).join()`), titles = () => page(`[...document.querySelectorAll("[data-column] input")].map(e=>e.value).join("|")`);
  check("the Columns step starts with the sixteen columns asked for", await shows("/Colonnes du Sheet/") && (await titles()) === "Order ID|Date|Customer Name|Phone|City|Address|Country Code|Product SKU|Product|Quantity|Cash to Collect|Currency|Ad Source|Status|Store|Note");
  check("the preview shows letters, titles and an example", await page(`(()=>{const t=[...document.querySelectorAll("[role=dialog] table tr")].map(r=>[...r.children].map(c=>c.textContent));return t[0].join("")==="ABCDEFGHIJKLMNOP"&&t[1][0]==="Order ID"&&t[2][3]==="+221771234567"&&t[2][6]==="SN"})()`));
  check("no technical name is shown instead of a text", !(await page("/order_id|customer_name|cash_to_collect|utm_source|undefined|\\{x\\}/.test(text())")));
  await both("5b-etape-colonnes");
  await button("Monter Nom du client"); await button("Retirer Adresse de livraison"); check("phone: two tabs, with their numbers, and the second one adds", await shows("/Dans le Sheet \\(15\\)/") && !(await page(`see(document.querySelector("[data-free=country]"))`))); await tap("/^Disponibles \\(12\\)$/"); await button("Ajouter Pays en toutes lettres"); await tap("/^Dans le Sheet \\(16\\)$/");
  check("phone: − takes out, + adds, arrows arrange", (await chosen()) === "order_id,customer_name,date,phone,city,country_code,product_sku,product,quantity,cash_to_collect,currency,ad_source,status,store,note,country");
  check("the order number has no − button", !(await page(`!!document.querySelector('[data-column=order_id] [aria-label^="Retirer"]')`)) && await shows("/Obligatoire/"));
  await button("Retirer Téléphone international"); check("taking out the phone warns, and still lets them go on", await shows("/Les livreurs en ont en général besoin/") && !(await page(`[...document.querySelectorAll("[role=dialog] button")].find(b=>/^Continuer$/.test(b.innerText)).disabled`))); await phone.picture("5c-avertissement-telephone");
  await language("fr"); await tap("/Revenir au modèle/"); check("back to the starting columns", (await chosen()).split(",").length === 16);
  await tap("/^Continuer$/"); await tap("/Tester la connexion/"); check("the test works, and the old orders are offered", await shows("/Ça marche/") && await shows("/déjà 2 commandes/")); await both("6-etape-test");
  await tap("/Ajouter les anciennes commandes/"); check("the two old orders are in the chosen tab", await until(() => numbers("dakar", 1).length === 2), numbers("dakar", 1).join());
  check("the other tab is untouched and the code is gone", numbers("dakar", 0).length === 0 && !JSON.stringify(sheet("dakar")).includes("STORAVID-"));

  await tap("/Ajouter un Sheet/"); await put("sheet-store", "Boutique Abidjan"); await tap("/^Continuer$/"); await tap("/C’est partagé/"); await put("sheet-link", link("abidjan")); await tap("/^Continuer$/"); await paste("abidjan"); await tap("/Vérifier le code/"); await shows("/Sheet trouvé/"); await tap("/^Continuer$/"); await shows("/Colonnes du Sheet/"); await tap("/^Continuer$/"); await tap("/Tester la connexion/"); await shows("/Ça marche/"); await tap("/Terminer/");
  check("second store connected to its own Sheet", await shows("/Commandes Abidjan/"));

  await signIn(MERCHANT.email); await go("/integrations/google-sheets");
  check("the other merchant sees none of it", await shows("/Aucun Google Sheet connecté/"));
  await tap("/Ajouter un Sheet/"); await tap("/^Continuer$/"); await tap("/C’est partagé/"); await put("sheet-link", link("abidjan")); await tap("/^Continuer$/"); await shows("/Pour prouver/"); await tap("/Vérifier le code/");
  check("a stolen link is not enough, and nothing about that Sheet is told", await shows("/Le code n’a pas été trouvé/") && !(await page("/Commandes Abidjan/.test(text())")));
  await put("sheet-link", link("awa")); await tap("/^Continuer$/"); await paste("awa"); await tap("/Vérifier le code/"); await shows("/Sheet trouvé/"); await tap("/^Continuer$/"); await shows("/Colonnes du Sheet/"); await tap("/^Continuer$/"); await tap("/Tester la connexion/"); await shows("/Ça marche/"); await tap("/Terminer/"); await shows("/Ventes Awa/");

  const sent = { dakar: [...old], abidjan: [], awa: [] };
  for (let i = 0; i < 12; i++) { const [s, owner, name] = [["dakar", OWNER.id, "Boutique Dakar"], ["abidjan", OWNER.id, "Boutique Abidjan"], ["awa", MERCHANT.id, "Boutique Awa"]][i % 3]; sent[s].push(await order(owner, name)); }
  const right = () => String(numbers("dakar", 1).sort()) === String(sent.dakar.sort()) && String(numbers("abidjan").sort()) === String(sent.abidjan.sort()) && String(numbers("awa").sort()) === String(sent.awa.sort());
  check("12 new orders, two merchants, three stores: each in its own Sheet, none elsewhere", await until(right, 25), `${numbers("dakar", 1).length} / ${numbers("abidjan").length} / ${numbers("awa").length}`);
  await db.query("update orders set status = 'delivered' where reference = $1", [sent.abidjan[0]]);
  check("a delivered order changes on its own line", await until(() => cell("abidjan", 0, sent.abidjan[0], "Status") === "Delivered") && right()); // no language chosen: English

  await signIn(OWNER.email); google.google.mode = "down"; const late = await order(OWNER.id, "Boutique Abidjan");
  check("Google is down: the order is saved all the same", (await db.query("select 1 from orders where reference = $1", [late])).rows.length === 1);
  await until(async () => (await db.query("select 1 from sheet_connections where state = 'error'")).rows.length === 1); await go("/integrations/google-sheets");
  check("the page says what happens and offers to resend", await shows("/Google ne répond pas/") && await shows("/Renvoyer les échecs \\(1\\)/")); await both("7-liste-erreur");
  google.google.mode = "ok"; await tap("/Renvoyer les échecs/", "/Commandes Abidjan/"); sent.abidjan.push(late);
  check("resent, once", await shows("/ont été envoyées/") && right());
  await tap("/^Pause$/", "/Commandes Dakar/"); await shows("/L’envoi est en pause/"); check("the pause message is neutral, not green", await page(`(()=>{const e=[...document.querySelectorAll("main [role=status]")].find(e=>/en pause/.test(e.innerText));return !!e&&/bg-cream/.test(e.className)&&!/success/.test(e.className)})()`)); const held = await order(OWNER.id, "Boutique Dakar"); await sleep(1500); check("on pause, nothing is sent", right()); await both("8-liste-pause");
  await tap("/Reprendre/", "/Commandes Dakar/"); sent.dakar.push(held); check("resumed: the waiting order goes", await until(right));
  await tap("/^Tester$/", "/Commandes Dakar/"); check("Test", await shows("/La connexion fonctionne/"));
  await tap("/^Modifier$/", "/Commandes Dakar/"); await tap("/^Continuer$/"); await tap("/C’est partagé/"); await tap("/^Continuer$/"); check("Edit: no second code for a Sheet already proven", await shows("/Sheet trouvé/") && (await page(`document.getElementById("sheet-tab").selectedOptions[0].text==="Livraisons"`))); 
  const left = async (ago = 0) => { await phone.run(`window.dispatchEvent(new Event("pagehide"));(()=>{const d=JSON.parse(localStorage.getItem("storavid-sheet-steps")||"null");if(d){d.leftAt-=${ago}*60000;localStorage.setItem("storavid-sheet-steps",JSON.stringify(d))}})()`); await go("/integrations/google-sheets"); await shows("/Dernière synchronisation/"); await sleep(800); return windows(); };
  check("left in the middle 31 minutes ago: nothing opens", (await left(31)) === 0);
  const editing = async () => { await tap("/^Modifier$/", "/Commandes Dakar/"); await tap("/^Continuer$/"); };
  await editing(); check("left 29 minutes ago: the same window, alone", (await left(29)) === 1 && await shows("/Modifier cette connexion/")); await button("Fermer"); check("closed: it never comes back", (await windows()) === 0 && (await left()) === 0);
  await editing(); await phone.run(`document.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape",bubbles:true}))`); await sleep(300); check("closed with Escape: the same", (await left()) === 0);
  await tap("/^Modifier$/", "/Commandes Dakar/"); check("only looked at: nothing to come back to", (await left()) === 0);
  await tap("/^Colonnes$/", "/Commandes Dakar/"); await tap("/^Annuler$/"); check("Cancel in Columns: nothing comes back", (await left()) === 0);
  // The columns of a Sheet that already has orders.
  await tap("/^Colonnes$/", "/Commandes Dakar/"); await shows("/Colonnes de « Commandes Dakar 2027 »/"); await size(1440, 900); await sleep(300);
  /** The same events a mouse makes when something is dragged. */
  const drag = (from, to, where = 0.2) => page(`(()=>{const a=document.querySelector(${JSON.stringify(from)}),b=document.querySelector(${JSON.stringify(to)}),d=new DataTransfer(),r=b.getBoundingClientRect(),at={bubbles:true,cancelable:true,dataTransfer:d,clientX:r.left+20,clientY:r.top+r.height*${where}};a.dispatchEvent(new DragEvent("dragstart",at));return new Promise(k=>setTimeout(()=>{b.dispatchEvent(new DragEvent("dragover",at));setTimeout(()=>{b.dispatchEvent(new DragEvent("drop",at));a.dispatchEvent(new DragEvent("dragend",at));k("ok")},60)},60))})()`).then(() => sleep(250));
  await drag("[data-column=status] [draggable]", "[data-column=date]"); await drag("[data-free=email]", "[data-column=date]"); await drag("[data-column=ad_source] [draggable]", "section:last-of-type [type=search]");
  check("computer: dragging arranges, adds and takes out", (await chosen()) === "order_id,status,email,date,customer_name,phone,city,address,country_code,product_sku,product,quantity,cash_to_collect,currency,store,note", await chosen());
  await page(`document.querySelector("[data-column=phone] [draggable]").dispatchEvent(new KeyboardEvent("keydown",{key:"ArrowUp",bubbles:true}))`); await sleep(200); check("keyboard: the arrow keys move a column", (await chosen()).startsWith("order_id,status,email,date,phone,customer_name"));
  const type = (key, v) => page(`(()=>{const e=document.querySelector("[data-column=${key}] input");Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(e,${JSON.stringify(v)});e.dispatchEvent(new Event("input",{bubbles:true}));return "ok"})()`).then(() => sleep(200));
  await type("phone", "Status"); check("two equal titles are explained and cannot be saved", await shows("/Deux colonnes ont le même titre/") && await page(`[...document.querySelectorAll("[role=dialog] button")].find(b=>/^Enregistrer$/.test(b.innerText)).disabled`)); await type("phone", "Téléphone client");
  await page(`(()=>{const e=document.querySelector("[role=dialog] [type=search]");Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(e,"telephone");e.dispatchEvent(new Event("input",{bubbles:true}))})()`); await sleep(200); check("the search ignores accents", (await page(`[...document.querySelectorAll("[data-free]")].map(e=>e.dataset.free).join()`)) === "local_phone"); await page(`(()=>{const e=document.querySelector("[role=dialog] [type=search]");Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(e,"");e.dispatchEvent(new Event("input",{bubbles:true}))})()`); await sleep(200);
  await phone.picture("13-colonnes-ordinateur"); await size(390, 844); await sleep(300); await phone.picture("13-colonnes-telephone");
  sheet("dakar", 1)[0][17] = "Livreur"; sheet("dakar", 1).slice(1).forEach((r, i) => { r[15] = `note ${i}`; r[17] = `Ibrahima ${i}`; });
  await tap("/^Enregistrer$/"); check("the effect is shown before anything changes", await shows("/Ce qui va changer/") && await shows("/Ajoutées : Email/") && await shows("/Retirées : Ad Source/") && await shows("/Phone devient Téléphone client/") && await shows("/Recommandé/") && place("dakar", 1, "Téléphone client") < 0); await both("14-effet");
  await page(`document.querySelector("input[value=update]").click()`); await tap("/^Appliquer$/");
  check("this tab rearranged: new titles and order, the merchant's column and notes kept", await shows("/Les colonnes sont enregistrées/", 15) && place("dakar", 1, "Status") === 1 && place("dakar", 1, "Téléphone client") >= 0 && place("dakar", 1, "Ad Source") >= 0 && right() && sheet("dakar", 1).slice(1).filter((r) => r?.length).every((r) => /^note \d/.test(r[place("dakar", 1, "Note")]) && /^Ibrahima/.test(r[place("dakar", 1, "Livreur")])), sheet("dakar", 1)[0].join("|"));
  await db.query("update orders set status = 'shipped' where reference = $1", [sent.dakar[1]]); check("a status change after that goes to the right cell", await until(() => cell("dakar", 1, sent.dakar[1], "Status") === "Expédiée"));
  await tap("/^Colonnes$/", "/Commandes Dakar/"); await language("en"); await tap("/^Enregistrer$/"); const statuses = () => [...new Set(sent.dakar.map((ref) => cell("dakar", 1, ref, "Status")))].sort().join(); check("another language: every line of that Sheet follows, without another question", await shows("/La langue des statuts est enregistrée/", 15) && await until(() => statuses() === "Pending,Shipped"), statuses()); await tap("/^Colonnes$/", "/Commandes Dakar/"); await language("fr"); await tap("/^Enregistrer$/"); await shows("/La langue des statuts est enregistrée/", 15); await until(() => statuses() === "En attente,Expédiée");
  await tap("/^Colonnes$/", "/Commandes Abidjan/"); await shows("/Copier les colonnes/"); await page(`(()=>{const e=document.querySelector("[role=dialog] select:not([data-status-language])");Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,"value").set.call(e,e.options[1].value);e.dispatchEvent(new Event("change",{bubbles:true}))})()`); await sleep(300);
  check("columns copied from the other Sheet", (await titles()).includes("Téléphone client") && (await chosen()).startsWith("order_id,status,email")); await tap("/^Enregistrer$/"); await shows("/Ce qui va changer/"); const before = JSON.stringify(sheet("abidjan")); await tap("/^Appliquer$/");
  check("a new tab with the new columns and every order; the old tab unchanged", await shows("/Le nouvel onglet est prêt/", 15) && await until(() => google.sheets.get(sid("abidjan")).tabs.length === 2 && String(numbers("abidjan", 1).sort()) === String(sent.abidjan.sort())) && JSON.stringify(sheet("abidjan")) === before);
  const right2 = () => String(numbers("dakar", 1).sort()) === String(sent.dakar.sort()) && String(numbers("abidjan", 1).sort()) === String(sent.abidjan.sort());
  const twenty = Array.from({ length: 20 }, (_, i) => [["dakar", "Boutique Dakar"], ["abidjan", "Boutique Abidjan"]][i % 2]); await Promise.all(twenty.map(async ([s, name]) => { sent[s].push(await order(OWNER.id, name)); }));
  check("20 orders at once in two Sheets with their own columns: none lost, none twice", await until(right2, 25), `${numbers("dakar", 1).length} / ${numbers("abidjan", 1).length}`);
  await phone.run(`localStorage.setItem("storavid-language","en")`); await go("/integrations/google-sheets"); await shows("/Last sync/"); await both("9-list-english"); await tap("/^Columns$/", "/Commandes Dakar/"); await shows("/Columns in the Sheet/"); await both("15-columns-english"); check("the app in English, the Sheet still in French", await page(`root().querySelector("[data-status-language]").value==="fr"`)); await tap("/^Cancel$/"); await french(); await go("/integrations/google-sheets"); await shows("/Dernière synchronisation/");
  await both("10-liste");
  await tap("/Déconnecter/", "/Commandes Abidjan/"); await shows("/ne sont pas supprimés/"); check("Disconnect is the only window", (await windows()) === 1); await both("11-deconnecter"); await tap("/^Déconnecter$/");
  check("disconnected: the Sheet keeps its lines", await shows("/Le Sheet est déconnecté/") && right2()); await order(OWNER.id, "Boutique Abidjan"); await sleep(1500); check("and receives nothing more", right2());
  await go("/stores"); await shows("/Voir son Google Sheet/"); check("“Créer le site de vente” on each store", await page("/Créer le site de vente/.test(text())&&!/Créer la boutique/.test(text())")); await both("12-boutiques");
  for (const w of [320, 375, 430]) { await size(w, 800); await go("/integrations/google-sheets"); await size(w, 800); await sleep(300); await tap("/^Colonnes$/", "/Commandes Dakar/"); await sleep(400); check(`nothing is cut off at ${w} px, Columns window included`, await phone.run(`document.documentElement.scrollWidth<=innerWidth&&(d=>d.scrollWidth<=d.clientWidth)(document.querySelector("[role=dialog]"))`)); }
  await google.stop();
} catch (e) { check("the test ran to the end", false, e.message); await phone?.picture("erreur"); }
console.log(`\n${results.filter(Boolean).length} of ${results.length} passed`);
await stop(); process.exit(results.every(Boolean) ? 0 : 1);
