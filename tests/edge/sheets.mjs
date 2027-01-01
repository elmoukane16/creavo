/**
 * TEST ONLY. Google Sheets by tapping the real screens in Microsoft Edge, with two merchants, three stores and three Sheets:
 *   NEW=dir PICTURES=dir node tests/edge/sheets.mjs      (dir holds a built version, see start.mjs)
 * Google is the stand-in in tests/support; the real one is never reached.
 */
import { fileURLToPath, pathToFileURL } from "node:url";
import { carryCalls, newTab, startGoogle } from "../support/google-stand-in.ts";
import { MERCHANT, OWNER } from "../support/local-supabase.ts";
import { Phone, sleep, startVersion, startWorld, stop, world } from "./bench.mjs";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));
const results = [];
const check = (name, ok, detail = "") => { results.push(ok); console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`); };
const TOOLS = `const see=e=>e.getClientRects().length>0;const root=()=>[...document.querySelectorAll("[role=dialog],[role=alertdialog]")].filter(see).at(-1)||document.querySelector("main");
const text=()=>document.body.innerText.replace(/\\u202f|\\u00a0/g," ");
const tap=(t,within)=>{const box=within?[...document.querySelectorAll("main li,main [class*=rounded-card]")].filter(e=>see(e)&&within.test(e.innerText)&&[...e.querySelectorAll("button,a")].some(b=>t.test(b.innerText))).at(-1):root();const b=[...(box?.querySelectorAll("button,a")??[])].find(e=>see(e)&&!e.disabled&&t.test(e.innerText.replace(/\\u00a0/g," ").trim()));if(!b)return "nothing to tap "+t;b.click();return "ok"};
const put=(id,v)=>{const e=document.getElementById(id);if(!e)return "no field "+id;const P=e.tagName==="SELECT"?HTMLSelectElement:HTMLInputElement;if(e.tagName==="SELECT"){const o=[...e.options].find(o=>o.value===v||o.text===v);if(!o||o.disabled)return "no choice "+v;v=o.value}Object.getOwnPropertyDescriptor(P.prototype,"value").set.call(e,v);e.dispatchEvent(new Event(e.tagName==="SELECT"?"change":"input",{bubbles:true}));return "ok"};`;
let phone;
const page = (code) => phone.run(`(()=>{${TOOLS}return (${code})})()`, 8000);
const must = async (code) => { let r; for (let i = 0; i < 25; i++) { r = await page(code); if (r === "ok") { await sleep(300); return; } await sleep(200); } throw new Error(`${r}: ${(await page("text()"))?.slice(0, 600)}`); };
const tap = (t, within) => must(`tap(${t}${within ? `,${within}` : ""})`);
const put = (id, v) => must(`put(${JSON.stringify(id)},${JSON.stringify(v)})`);
const shows = async (what, seconds = 10) => { for (let i = 0; i < seconds * 5; i++) { if (await page(`${what}.test(text())`)) return true; await sleep(200); } return false; };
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
  const sheet = (s, tab = 0) => google.sheets.get(sid(s)).tabs[tab].cells, numbers = (s, tab) => sheet(s, tab).slice(1).map((r) => r?.[1]).filter(Boolean);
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
  await put("sheet-tab", "Livraisons"); await tap("/^Continuer$/"); await tap("/Tester la connexion/"); check("the test works, and the old orders are offered", await shows("/Ça marche/") && await shows("/déjà 2 commandes/")); await both("6-etape-test");
  await tap("/Ajouter les anciennes commandes/"); check("the two old orders are in the chosen tab", await until(() => numbers("dakar", 1).length === 2), numbers("dakar", 1).join());
  check("the other tab is untouched and the code is gone", numbers("dakar", 0).length === 0 && !JSON.stringify(sheet("dakar")).includes("STORAVID-"));

  await tap("/Ajouter un Sheet/"); await put("sheet-store", "Boutique Abidjan"); await tap("/^Continuer$/"); await tap("/C’est partagé/"); await put("sheet-link", link("abidjan")); await tap("/^Continuer$/"); await paste("abidjan"); await tap("/Vérifier le code/"); await shows("/Sheet trouvé/"); await tap("/^Continuer$/"); await tap("/Tester la connexion/"); await shows("/Ça marche/"); await tap("/Terminer/");
  check("second store connected to its own Sheet", await shows("/Commandes Abidjan/"));

  await signIn(MERCHANT.email); await go("/integrations/google-sheets");
  check("the other merchant sees none of it", await shows("/Aucun Google Sheet connecté/"));
  await tap("/Ajouter un Sheet/"); await tap("/^Continuer$/"); await tap("/C’est partagé/"); await put("sheet-link", link("abidjan")); await tap("/^Continuer$/"); await shows("/Pour prouver/"); await tap("/Vérifier le code/");
  check("a stolen link is not enough, and nothing about that Sheet is told", await shows("/Le code n’a pas été trouvé/") && !(await page("/Commandes Abidjan/.test(text())")));
  await put("sheet-link", link("awa")); await tap("/^Continuer$/"); await paste("awa"); await tap("/Vérifier le code/"); await shows("/Sheet trouvé/"); await tap("/^Continuer$/"); await tap("/Tester la connexion/"); await shows("/Ça marche/"); await tap("/Terminer/"); await shows("/Ventes Awa/");

  const sent = { dakar: [...old], abidjan: [], awa: [] };
  for (let i = 0; i < 12; i++) { const [s, owner, name] = [["dakar", OWNER.id, "Boutique Dakar"], ["abidjan", OWNER.id, "Boutique Abidjan"], ["awa", MERCHANT.id, "Boutique Awa"]][i % 3]; sent[s].push(await order(owner, name)); }
  const right = () => String(numbers("dakar", 1).sort()) === String(sent.dakar.sort()) && String(numbers("abidjan").sort()) === String(sent.abidjan.sort()) && String(numbers("awa").sort()) === String(sent.awa.sort());
  check("12 new orders, two merchants, three stores: each in its own Sheet, none elsewhere", await until(right, 25), `${numbers("dakar", 1).length} / ${numbers("abidjan").length} / ${numbers("awa").length}`);
  await db.query("update orders set status = 'delivered' where reference = $1", [sent.abidjan[0]]);
  check("a delivered order changes on its own line", await until(() => sheet("abidjan").filter((r) => r?.[1] === sent.abidjan[0]).map((r) => r[11]).join() === "Livrée") && right());

  await signIn(OWNER.email); google.google.mode = "down"; const late = await order(OWNER.id, "Boutique Abidjan");
  check("Google is down: the order is saved all the same", (await db.query("select 1 from orders where reference = $1", [late])).rows.length === 1);
  await until(async () => (await db.query("select 1 from sheet_connections where state = 'error'")).rows.length === 1); await go("/integrations/google-sheets");
  check("the page says what happens and offers to resend", await shows("/Google ne répond pas/") && await shows("/Renvoyer les échecs \\(1\\)/")); await both("7-liste-erreur");
  google.google.mode = "ok"; await tap("/Renvoyer les échecs/", "/Commandes Abidjan/"); sent.abidjan.push(late);
  check("resent, once", await shows("/ont été envoyées/") && right());
  await tap("/^Pause$/", "/Commandes Dakar/"); await shows("/L’envoi est en pause/"); check("the pause message is neutral, not green", await page(`(()=>{const e=[...document.querySelectorAll("main [role=status]")].find(e=>/en pause/.test(e.innerText));return !!e&&/bg-cream/.test(e.className)&&!/success/.test(e.className)})()`)); const held = await order(OWNER.id, "Boutique Dakar"); await sleep(1500); check("on pause, nothing is sent", right()); await both("8-liste-pause");
  await tap("/Reprendre/", "/Commandes Dakar/"); sent.dakar.push(held); check("resumed: the waiting order goes", await until(right));
  await tap("/^Tester$/", "/Commandes Dakar/"); check("Test", await shows("/La connexion fonctionne/"));
  await tap("/^Modifier$/", "/Commandes Dakar/"); await tap("/^Continuer$/"); await tap("/C’est partagé/"); await tap("/^Continuer$/"); check("Edit: no second code for a Sheet already proven", await shows("/Sheet trouvé/") && (await page(`document.getElementById("sheet-tab").selectedOptions[0].text==="Livraisons"`))); await tap("/./"); await sleep(400);
  await phone.run(`localStorage.setItem("storavid-language","en")`); await go("/integrations/google-sheets"); await shows("/Last sync/"); await both("9-list-english"); await french(); await go("/integrations/google-sheets"); await shows("/Dernière synchronisation/");
  await both("10-liste");
  await tap("/Déconnecter/", "/Commandes Abidjan/"); await shows("/ne sont pas supprimés/"); await both("11-deconnecter"); await tap("/^Déconnecter$/");
  check("disconnected: the Sheet keeps its lines", await shows("/Le Sheet est déconnecté/") && right()); await order(OWNER.id, "Boutique Abidjan"); await sleep(1500); check("and receives nothing more", right());
  await go("/stores"); await shows("/Voir son Google Sheet/"); check("“Créer le site de vente” on each store", await page("/Créer le site de vente/.test(text())&&!/Créer la boutique/.test(text())")); await both("12-boutiques");
  for (const w of [320, 375, 430]) { await size(w, 800); await go("/integrations/google-sheets"); await size(w, 800); await sleep(300); check(`nothing is cut off at ${w} px`, await phone.run("document.documentElement.scrollWidth<=innerWidth")); }
  await google.stop();
} catch (e) { check("the test ran to the end", false, e.message); await phone?.picture("erreur"); }
console.log(`\n${results.filter(Boolean).length} of ${results.length} passed`);
await stop(); process.exit(results.every(Boolean) ? 0 : 1);
