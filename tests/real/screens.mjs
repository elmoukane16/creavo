/**
 * BY HAND ONLY: the real screens in Microsoft Edge, with the real Google, two accounts and two real test Sheets.
 *   NEW=dir PICTURES=dir GOOGLE_SERVICE_ACCOUNT_FILE=... node tests/real/screens.mjs <link 1> <link 2>      (dir holds a built version)
 * The database lives in this computer's memory. Works only in new tabs ("Écrans ..."); every buyer is invented.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { googleEmail } from "../../src/lib/server/google.ts";
import { spreadsheetId } from "../../src/lib/sheets/format.ts";
import { Phone, sleep, startVersion, startWorld, stop, world } from "../edge/bench.mjs";
import { hands } from "../edge/hands.mjs";
import { carryCalls } from "../support/google-stand-in.ts";
import { MERCHANT, OWNER } from "../support/local-supabase.ts";
import { addSheetForTest, readTab, writeCells } from "./by-hand.mjs";

const results = [], check = (name, ok, detail = "") => { results.push(Boolean(ok)); console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`); };
const links = process.argv.slice(2), ids = links.map(spreadsheetId), mark = Date.now().toString(36).slice(-4).toUpperCase();
let phone;
const { page, tap, put, button, windows, language, shows } = hands(() => phone);
const until = async (test, seconds = 40) => { for (let i = 0; i < seconds / 2; i++) { if (await test()) return true; await sleep(2000); } return false; }; // Google counts each reading
const go = async (path) => { await phone.launch(path); await phone.watch(8, ["page", "sign in"]); await sleep(900); };
/** Sharp pictures, for the computer and for the phone. */
async function picture(name) {
  for (const [kind, width, height] of [["telephone", 390, 844], ["ordinateur", 1280, 800]]) {
    await phone.send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 2, mobile: width < 800 }, phone.session); await sleep(600);
    const { data } = await phone.send("Page.captureScreenshot", { format: "png" }, phone.session, 8000);
    if (data && process.env.PICTURES) { mkdirSync(process.env.PICTURES, { recursive: true }); writeFileSync(join(process.env.PICTURES, `${name}-${kind}.png`), Buffer.from(data, "base64")); }
  }
  await phone.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true }, phone.session); await sleep(300);
}

try {
  const supabase = await startWorld(), db = supabase.db;
  delete process.env.GOOGLE_SERVICE_ACCOUNT_JSON;
  world.app = await startVersion(process.env.NEW, 3213, fileURLToPath(new URL("../..", import.meta.url))); await carryCalls(db, () => "http://127.0.0.1:3213");
  const shops = [];
  for (const [i, [owner, name]] of [[OWNER, "Boutique Dakar"], [MERCHANT, "Boutique Awa"]].entries()) {
    const tab = await addSheetForTest(ids[i], `Écrans ${mark}`);
    shops.push({ owner, name, sheet: ids[i], link: links[i], tab: tab.sheetId, title: tab.title, store: (await db.query("insert into stores (owner_id, name, currency) values ($1, $2, 'XOF') returning id", [owner.id, name])).rows[0].id, refs: [] });
  }
  const [dakar, awa] = shops;
  let n = 0;
  const order = async (s) => { const ref = `E${mark}-${String(++n).padStart(2, "0")}`; s.refs.push(ref); await db.query("insert into orders (owner_id, store_id, reference, customer_name, customer_contact, city, address, product_name, items, total, currency, source) values ($1,$2,$3,$4,'+221 77 000 00 ' || $5,'Dakar','Rue 10','Lampe solaire',1,12500,'XOF','checkout')", [s.owner.id, s.store, ref, `Cliente Exemple ${n}`, String(10 + n)]); return ref; };
  const rows = async (s) => (await readTab(s.sheet, s.tab)).rows, at = (r, title) => r[0]?.indexOf(title) ?? -1;
  const statuses = async (s) => { const r = await rows(s); return s.refs.map((ref) => { const lines = r.filter((x) => x[at(r, "Order ID")] === ref); return lines.length === 1 ? lines[0][at(r, "Status")] : `${lines.length} lines`; }); };
  const signIn = async (who) => { await phone.send("Network.clearBrowserCookies", {}, phone.session); await phone.launch("/sign-in"); await sleep(1200); await phone.run(`fetch("/api/auth/sign-in",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({email:"${who.email}",password:"local-test-only"})}).then(r=>r.status)`, 8000); await phone.run(`localStorage.setItem("storavid-language","fr")`); await go("/integrations/google-sheets"); };
  const code = async () => { await shows("/Pour prouver/"); return page(`[...document.querySelectorAll("[role=dialog] input")].map(i=>i.value).find(v=>/^STORAVID-/.test(v))`); };
  /** Leaves STORAVID, then opens it again by its icon, as if `minutes` had gone by. */
  const comeBack = async (minutes = 0) => { await phone.run(`window.dispatchEvent(new Event("pagehide"));(()=>{const k="storavid-sheet-steps",d=JSON.parse(localStorage.getItem(k)||"null");if(d){d.leftAt-=${minutes}*60000;localStorage.setItem(k,JSON.stringify(d))}})()`); await phone.launch("/"); await phone.watch(8, ["page"]); await sleep(2000); return windows(); };
  const link = async (s) => { await put("sheet-link", s.link); await tap("/^Continuer$/"); const c = await code(); await writeCells(s.sheet, s.title, [{ cells: "C4", values: [[c]] }]); await tap("/Vérifier le code/"); await shows("/Sheet trouvé/", 20); await put("sheet-tab", s.title); await tap("/^Continuer$/"); await shows("/Langue des statuts/"); };

  for (let i = 0; i < 2; i++) await order(dakar);
  phone = await Phone.start(); await signIn(OWNER);
  await tap("/Ajouter un Sheet/"); await tap("/^Continuer$/");
  const email = googleEmail(); await until(() => page(`[...document.querySelectorAll("[role=dialog] input")].some(i=>i.value===${JSON.stringify(email)})`), 10);
  check("the real STORAVID address is shown", await page(`[...document.querySelectorAll("[role=dialog] input")].some(i=>i.value===${JSON.stringify(email)})`) && !/stand-in|local/.test(email)); await picture("partage");
  await tap("/C’est partagé/"); await put("sheet-link", dakar.link); await tap("/^Continuer$/"); const first = await code();
  check("left 29 minutes ago while pasting the code: the same window, alone, same code", (await comeBack(29)) === 1 && (await code()) === first);
  check("left 31 minutes ago: nothing opens", (await comeBack(31)) === 0);
  await go("/integrations/google-sheets"); await tap("/Ajouter un Sheet/"); await tap("/^Continuer$/"); await tap("/C’est partagé/"); await button("Fermer"); check("after Close: it never comes back", (await comeBack()) === 0);

  await go("/integrations/google-sheets"); await tap("/Ajouter un Sheet/"); await tap("/^Continuer$/"); await tap("/C’est partagé/"); await link(dakar);
  check("the language of the statuses is English until chosen", await page(`root().querySelector("[data-status-language]").value==="en"`)); await language("fr"); await picture("colonnes");
  await tap("/^Disponibles \\(11\\)$/"); await picture("disponibles"); await button("Ajouter E-mail enregistré dans Clients"); check("the second tab adds, the numbers follow", await shows("/Dans le Sheet \\(17\\)/") && await shows("/Disponibles \\(10\\)/"));
  await tap("/^Dans le Sheet/"); await button("Retirer E-mail enregistré dans Clients"); await tap("/^Continuer$/"); await tap("/Tester la connexion/"); check("real Sheet connected from the screens, old orders offered", await shows("/Ça marche/", 25) && await shows("/déjà 2 commandes/"));
  await tap("/Ajouter les anciennes commandes/"); check("the old orders are in the real Sheet, in French", await until(async () => String(await statuses(dakar)) === "En attente,En attente"), String(await statuses(dakar)));
  await shows("/TEST STORAVID 1/"); check("after the end: it never comes back", (await comeBack()) === 0);

  await go("/integrations/google-sheets"); await tap("/^Modifier$/"); check("Edit only looked at, then left: nothing comes back", (await comeBack()) === 0);
  await go("/integrations/google-sheets"); await shows("/TEST STORAVID 1/"); await picture("liste"); await tap("/^Déconnecter$/"); check("Disconnect: one window only", (await windows()) === 1 && await shows("/Déconnecter ce Sheet/")); await picture("deconnecter"); await tap("/^Annuler$/"); check("after Cancel: no window, and none after coming back", (await windows()) === 0 && (await comeBack()) === 0);

  await phone.run(`localStorage.setItem("storavid-language","en")`); await go("/integrations/google-sheets"); await shows("/Last sync/"); await db.query("update orders set status = 'confirmed' where reference = $1", [dakar.refs[0]]); await order(dakar);
  check("the app in English: this Sheet stays in French", await until(async () => String(await statuses(dakar)) === "Confirmée,En attente,En attente"), String(await statuses(dakar)));

  await signIn(MERCHANT); check("the second account sees nothing of the first", await shows("/Aucun Google Sheet connecté/") && !(await page("/TEST STORAVID 1/.test(text())")));
  await tap("/Ajouter un Sheet/"); await tap("/^Continuer$/"); await tap("/C’est partagé/"); await link(awa); await tap("/^Continuer$/"); await tap("/Tester la connexion/"); await shows("/Ça marche/", 25); await tap("/Terminer/"); await shows("/TEST STORAVID 2/"); await order(awa); await order(awa);
  check("second account, app in French, Sheet in English", await until(async () => String(await statuses(awa)) === "Pending,Pending"), String(await statuses(awa)));

  await sleep(20_000); await Promise.all(Array.from({ length: 20 }, (_, i) => order(i % 2 ? dakar : awa))); await db.query("update orders set status = 'shipped' where reference = $1", [dakar.refs[1]]);
  check("20 orders at once, two accounts: none lost, none twice", await until(async () => [...await statuses(dakar), ...await statuses(awa)].every((w) => /^(En attente|Confirmée|Expédiée|Pending)$/.test(w)), 60) && (await rows(dakar)).length === 14 && (await rows(awa)).length === 13, `${(await rows(dakar)).length - 1} and ${(await rows(awa)).length - 1}`);

  await signIn(OWNER); const r = await rows(dakar), title = (t) => writeCells(dakar.sheet, dakar.title, [{ cells: `${String.fromCharCode(65 + at(r, "Status"))}1`, values: [[t]] }]);
  await title("Mon statut"); await db.query("update orders set status = 'delivered' where reference = $1", [dakar.refs[2]]); await until(async () => (await db.query("select 1 from sheet_connections where error = 'headers_changed'")).rows.length === 1); await go("/integrations/google-sheets");
  check("a title renamed by hand: the page says what to do", await shows("/titre de colonne a été changé/"));
  await title("Status"); await tap("/Renvoyer les échecs/"); check("put back: the waiting change arrives", await shows("/ont été envoyées/", 20) && (await statuses(dakar))[2] === "Livrée");
  const french = await statuses(dakar);
  await tap("/^Colonnes$/"); await language("en"); await tap("/^Enregistrer$/"); check("French to English in Columns: every line of the real Sheet follows", await shows("/La langue des statuts est enregistrée/", 25) && await until(async () => (await statuses(dakar)).every((w) => /^(Pending|Confirmed|Shipped|Delivered)$/.test(w))), `${[...new Set(french)].join()} -> ${[...new Set(await statuses(dakar))].join()}`);
  await tap("/^Colonnes$/"); await language("fr"); await tap("/^Enregistrer$/"); await until(async () => String(await statuses(dakar)) === String(french)); check("and back to French", String(await statuses(dakar)) === String(french));
  check("the other Sheet did not change", (await statuses(awa)).every((w) => w === "Pending"));
  console.log(`Tabs: ${dakar.title} #${dakar.tab} and #${awa.tab}`);
} catch (e) { check("the test ran to the end", false, e.code ?? e.message); await phone?.picture("erreur"); }
console.log(`\n${results.filter(Boolean).length} of ${results.length} passed`);
await stop(); process.exit(results.every(Boolean) ? 0 : 1);
