/**
 * BY HAND ONLY: a buyer orders on a real sales page in Microsoft Edge, and the order goes to a real Google Sheet with the ad it came from.
 *   NEW=dir GOOGLE_SERVICE_ACCOUNT_FILE=... node tests/real/ad-source.mjs <link>      (dir holds a built version)
 * Also Pause and Resume, pressed on the real screen. The database lives in this computer's memory; every buyer is invented.
 */
import { fileURLToPath } from "node:url";
import { spreadsheetId, startColumns } from "../../src/lib/sheets/format.ts";
import { connectSheet, proveSheet, startProof } from "../../src/lib/server/sheets.ts";
import { Phone, sleep, startVersion, startWorld, stop, world } from "../edge/bench.mjs";
import { hands } from "../edge/hands.mjs";
import { carryCalls } from "../support/google-stand-in.ts";
import { ANON_KEY, MERCHANT, OWNER, SERVICE_KEY } from "../support/local-supabase.ts";
import { addSheetForTest, readTab, writeCells } from "./by-hand.mjs";

const results = [], check = (name, ok, detail = "") => { results.push(Boolean(ok)); console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`); };
const sheet = spreadsheetId(process.argv[2]), mark = Date.now().toString(36).slice(-4).toUpperCase(), UTM = [["utm_source", "UTM Source"], ["utm_campaign", "UTM Campaign"], ["utm_content", "UTM Content"]];
let phone; const { page, tap, shows } = hands(() => phone);
const until = async (test, seconds = 60) => { for (let i = 0; i < seconds / 3; i++) { if (await test()) return true; await sleep(3000); } return false; };

try {
  const supabase = await startWorld(), db = supabase.db, config = { url: supabase.url, anonKey: ANON_KEY, serviceKey: SERVICE_KEY };
  delete process.env.GOOGLE_SERVICE_ACCOUNT_JSON;
  world.app = await startVersion(process.env.NEW, 3213, fileURLToPath(new URL("../..", import.meta.url))); await carryCalls(db, () => "http://127.0.0.1:3213");
  const one = async (q, v = []) => (await db.query(q, v)).rows[0];
  const store = (await one("insert into stores (owner_id, name, currency) values ($1,'Boutique Dakar','XOF') returning id", [OWNER.id])).id;
  const product = (await one("insert into products (owner_id, name, slug, price, currency, category, target_country, target_language, target_audience) values ($1,'Lampe solaire','lampe',12500,'XOF','Home','Senegal','French','everyone') returning id", [OWNER.id])).id;
  const other = (await one("insert into stores (owner_id, name, currency) values ($1,'Boutique Awa','XOF') returning id", [MERCHANT.id])).id, theirs = (await one("insert into products (owner_id, name, slug, price, currency, category, target_country, target_language, target_audience) values ($1,'Autre','autre',9000,'XOF','Home','Senegal','French','everyone') returning id", [MERCHANT.id])).id;
  for (const [owner, p, s, slug, title] of [[OWNER.id, product, store, "lampe-solaire", "Lampe solaire"], [OWNER.id, product, store, "ventilateur", "Ventilateur"], [MERCHANT.id, theirs, other, "autre-vendeur", "Autre"]])
    await db.query("insert into landing_pages (owner_id, product_id, store_id, slug, title, price, currency, status, published_at) values ($1,$2,$3,$4,$5,12500,'XOF','published',now())", [owner, p, s, slug, title]);

  const tab = await addSheetForTest(sheet, `Ad Source ${mark}`), { code } = await startProof(config, OWNER.id, sheet);
  await writeCells(sheet, tab.title, [{ cells: "C4", values: [[code]] }]); await proveSheet(config, OWNER.id, sheet);
  const columns = startColumns(), after = columns.findIndex((c) => c.key === "ad_source") + 1; columns.splice(after, 0, ...UTM.map(([key, title]) => ({ key, title })));
  await connectSheet(config, OWNER.id, { id: null, storeId: store, sheet, tabId: tab.sheetId, language: "en", columns });
  const lines = async () => { const [titles, ...rows] = (await readTab(sheet, tab.sheetId)).rows; return rows.map((r) => Object.fromEntries(titles.map((t, i) => [t, r[i] ?? ""]))); };

  /** One buyer: the addresses they open, one after the other, and the order on the last one. */
  const buy = async (visits, name, number, slow = false) => { // slow: left the first page before its scripts arrived
    for (const [i, path] of visits.entries()) { world.script = slow && i === 0 ? "gone" : "ok"; await phone.launch(path); await phone.watch(10, ["page"]); await sleep(1500); }
    await sleep(3000); // the database refuses an order sent in the first seconds
    await phone.run(`(()=>{const v=${JSON.stringify({ name, phone: number, city: "Dakar", address: "Rue 10, Médina" })};for(const [k,x] of Object.entries(v)){const e=document.querySelector("form [name="+k+"]");Object.getOwnPropertyDescriptor(e.tagName==="TEXTAREA"?HTMLTextAreaElement.prototype:HTMLInputElement.prototype,"value").set.call(e,x);e.dispatchEvent(new Event("input",{bubbles:true}))}document.querySelector("form [type=submit]").click()})()`, 8000);
    for (let i = 0; i < 40; i++) { if (await phone.run(`/Merci|reçue|Thank/i.test(document.querySelector("[role=status]")?.innerText??"")`, 4000)) return true; await sleep(300); }
    console.log(await phone.run("document.body.innerText.slice(-500)", 4000)); return false;
  };
  const line = async (name) => (await lines()).filter((r) => r["Customer Name"] === name);
  const show = (r) => r && [r.Phone, r["Ad Source"], ...UTM.map(([, t]) => r[t])].map((v) => v || "empty").join(" | ");
  const AD = "?utm_source=facebook&utm_campaign=test&utm_content=video1", ALL = "facebook / test / video1", A = "/p/lampe-solaire", B = "/p/ventilateur";

  phone = await Phone.start();
  for (const [what, visits, name, number, expected, slow] of [
    ["slow line: left the ad page before its scripts arrived, then another page", [A + AD, B], "Cliente Exemple Lente", "77 000 00 28", ALL, true],
    ["ad link, then another sales page of the shop, then the order", [A + AD, B], "Cliente Exemple Pub", "77 000 00 21", ALL],
    ["same browser, a new visit without UTM", [A], "Cliente Exemple Directe", "77 000 00 22", ""],
    ["ad link, order on the same page", [A + AD], "Cliente Exemple Simple", "+221 77 000 00 23", ALL],
    ["fbclid only, then another page", [`${A}?fbclid=IwAR0exemple`, B], "Cliente Exemple Fbclid", "00221 77 000 00 24", "facebook"],
    ["ttclid only", [`${A}?ttclid=E.C.P.exemple`], "Cliente Exemple Ttclid", "77 000 00 25", "tiktok"],
    ["ad of this shop, then the page of ANOTHER merchant", [A + AD, "/p/autre-vendeur", A], "Cliente Exemple Retour", "77 000 00 26", ALL],
  ]) {
    const ordered = await buy(visits, name, number, slow); await until(async () => (await line(name)).length);
    const got = await line(name); check(`${what}: Ad Source is ${expected || "empty"}`, ordered && got.length === 1 && got[0]["Ad Source"] === expected && (expected || UTM.every(([, t]) => !got[0][t])), show(got[0]));
  }
  check("ad of this shop, order on the page of ANOTHER merchant: that merchant is told nothing", await buy([A + AD, "/p/autre-vendeur"], "Cliente Exemple Ailleurs", "77 000 00 27") && (await one("select ad_source || utm_source || utm_campaign || utm_content as s from orders where customer_name = 'Cliente Exemple Ailleurs' and owner_id = $1", [MERCHANT.id])).s === "");
  check("every phone keeps its + and its zeros, as text", (await lines()).every((r) => /^\+22177000002[1-8]$/.test(r.Phone)), (await lines()).map((r) => r.Phone).join(", "));

  await phone.launch("/sign-in"); await sleep(1200); await phone.run(`fetch("/api/auth/sign-in",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({email:"${OWNER.email}",password:"local-test-only"})}).then(r=>r.status)`, 8000); await phone.run(`localStorage.setItem("storavid-language","fr")`);
  await phone.launch("/integrations/google-sheets"); await phone.watch(8, ["page"]); await sleep(900);
  await tap("/^(Pause|Mettre en pause)$/"); await shows("/en pause/i");
  const first = (await line("Cliente Exemple Pub"))[0]["Order ID"];
  await db.query("update orders set status = 'confirmed' where reference = $1", [first]); await sleep(15_000);
  check("on pause: a change waits, the real Sheet does not move", (await line("Cliente Exemple Pub"))[0].Status === "Pending" && (await one("select count(*)::int as n from sheet_jobs")).n === 1);
  await tap("/^Reprendre$/"); check("resumed: the change arrives on the right line", await until(async () => (await line("Cliente Exemple Pub"))[0].Status === "Confirmed") && (await line("Cliente Exemple Directe"))[0].Status === "Pending" && (await lines()).length === 7);
  console.log(`Tab: ${tab.title} #${tab.sheetId}`);
} catch (e) { check("the test ran to the end", false, e.stack ?? e.message); if (phone) console.log(String(await page("text()")).slice(0, 700)); }
console.log(`\n${results.filter(Boolean).length} of ${results.length} passed`);
await stop(); process.exit(results.every(Boolean) ? 0 : 1);
