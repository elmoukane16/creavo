/**
 * TEST ONLY. Opening STORAVID when things go wrong, in the real Microsoft Edge. Run by hand, because it needs built versions:
 *   ONLINE=dir NEW=dir NEXT=dir OFF=dir node tests/edge/start.mjs     (each dir holds one built version; OFF: SERVICE_WORKER=off)
 * Rules checked in every case: a way out, or the app, within 8 seconds; never white or the logo for good; no chain of reloads.
 */
import { fileURLToPath } from "node:url";
import { light, Phone, sleep, startVersion, startWorld, stop, tell, world } from "./bench.mjs";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));
const results = [];
const GOOD = ["page", "way out", "sign in"];
const at = (seen, what) => { const s = seen.find(([, n]) => what.includes(n)); return s ? Number(s[0]) : Infinity; };
function check(name, seen, loads, ok, most = 3) {
  const last = seen.at(-1)[1], first = at(seen, GOOD);
  const fine = ok && GOOD.includes(last) && first <= 8.6 && loads <= most;
  results.push(fine);
  console.log(`${fine ? "PASS" : "FAIL"}  ${name}\n      ${tell(seen)} | page loads: ${loads}`);
}
const heal = () => { world.site = world.db = world.script = "ok"; };

let phone;
const open = async (seconds = 11, until) => { await phone.launch(); return phone.watch(seconds, until); };
const ready = async (clean = true) => { heal(); const seen = await open(12, ["page"]); if (clean) await phone.run(`caches.delete("storavid-aside").then(()=>sessionStorage.clear())`); await sleep(1200); return seen; };
const where = () => phone.run(`location.pathname+(document.querySelector("[data-next]")?" (new version)":" (old version)")`);

try {
  await startWorld();
  const [online, fresh, next, off] = await Promise.all([["ONLINE", 3211], ["NEW", 3212], ["NEXT", 3213], ["OFF", 3214]].map(([n, p]) => startVersion(process.env[n], p, ROOT)));
  phone = await Phone.start();
  console.log(`${phone.version}\n`);

  console.log("1. From the version online today to the new one");
  world.app = online;
  await phone.signIn(); await ready();
  await phone.run(`navigator.serviceWorker.register("/sw.js").then(()=>navigator.serviceWorker.ready).then(()=>caches.open("left-by-an-older-version")).then(c=>c.put("/x",new Response("old"))).then(()=>1)`);
  console.log("      before:", JSON.stringify(await phone.workers()));
  world.app = fresh; world.cut();
  let loads;
  let seen = await open(6); check("first opening after the update, old worker and old cache in place", seen, phone.loads, at(seen, ["page"]) < 8);
  await sleep(1500); let now = await phone.workers();
  seen = await open(6); check("second opening", seen, phone.loads, at(seen, ["page"]) < 8 && seen.some(([, n]) => n === "logo"));
  now = await phone.workers(); check("the old cache is gone and only the new one is left", [["0.0", now.caches.join() === "storavid-files-2" ? "page" : "nothing yet"]], 0, true);
  console.log("      after: ", JSON.stringify(now), "\n");

  // Filmed: every picture Edge draws from the tap on the icon to the page, with and without a slow style file.
  for (const slow of [0, 1500]) {
    world.slowStyle = slow;
    if (slow) { await phone.run(`caches.keys().then(l=>Promise.all(l.map(n=>caches.delete(n))))`); await phone.send("Network.clearBrowserCache", {}, phone.session); }
    await phone.launch("/", true); await sleep(3500 + slow);
    const brightest = Math.max(0, ...phone.frames.map(([, png]) => light(png))), fine = phone.frames.length > 2 && brightest < 110;
    results.push(fine); console.log(`${fine ? "PASS" : "FAIL"}  no white flash${slow ? ", style file 1.5 s late" : ""}: brightest of ${phone.frames.length} pictures is ${brightest} of 255`);
  }
  world.slowStyle = 0; console.log("");

  console.log("2. A second update, with the old JavaScript files deleted");
  world.app = next; world.cut();
  // The app was left open on the old version: its next page needs a file that no longer exists.
  await phone.run(`window.__old=1`);
  const before = phone.loads;
  await phone.run(`document.querySelector('[data-tab-bar] a[href="/orders"]').click()`);
  phone.at = Date.now();
  seen = await phone.watch(7); let place = await where(); check(`app left open, then Orders is tapped: ${place}`, seen, phone.loads - before, place.startsWith("/orders"), 2);
  // The same, when nothing of the old version was kept: the file it asks for is really gone.
  world.app = fresh; await ready(); await phone.run(`caches.keys().then(l=>Promise.all(l.map(n=>caches.delete(n))))`); await phone.send("Network.clearBrowserCache", {}, phone.session);
  world.app = next; world.cut(); world.asked = []; loads = phone.loads;
  await phone.run(`document.querySelector('[data-tab-bar] a[href="/orders"]').click()`); phone.at = Date.now();
  seen = await phone.watch(7); place = await where(); check(`the same, with the old files really gone: ${place}`, seen, phone.loads - loads, place === "/orders (new version)", 2);
  seen = await open(6); check("app closed and opened again", seen, phone.loads, at(seen, ["page"]) < 8);
  // The worst case: the page itself is an old copy, so every file it names is gone.
  world.app = fresh; await ready();
  await phone.run(`caches.keys().then(l=>Promise.all(l.map(n=>caches.delete(n))))`);
  await phone.send("Network.clearBrowserCache", {}, phone.session);
  world.site = "gone"; seen = await open(9); check("old page whose files are all gone", seen, phone.loads, true, 4);
  heal(); await phone.run(`sessionStorage.clear()`); console.log("");

  console.log("3. Supabase never answers");
  world.app = fresh; await ready();
  world.db = "hang"; seen = await open(12); check("session still valid", seen, phone.loads, seen.at(-1)[1] === "way out"); await phone.picture("supabase-silent");
  await phone.tap("/Réessayer|Try again/"); phone.at = Date.now(); loads = phone.loads;
  seen = await phone.watch(11); check("“Try again” while it is still silent", seen, phone.loads - loads, seen.at(-1)[1] === "way out");
  heal(); world.cut(); await phone.tap("/Réessayer|Try again/"); phone.at = Date.now(); loads = phone.loads;
  seen = await phone.watch(8, ["page"]); check("“Try again” once it answers", seen, phone.loads - loads, seen.at(-1)[1] === "page");
  await ready(); world.db = "hang"; await open(12, ["way out"]); await phone.tap("/Se reconnecter|Sign in again/"); phone.at = Date.now(); loads = phone.loads;
  seen = await phone.watch(8, ["sign in"]); check("“Sign in again” while it is still silent", seen, phone.loads - loads, seen.at(-1)[1] === "sign in"); heal(); world.cut();
  await phone.signIn(); await ready();
  await phone.run(`caches.open("storavid-aside").then(c=>c.put("/aside",new Response(String(Date.now()))))`);
  world.site = "hang"; seen = await open(12); check("the site never answers, just after a clean start", seen, phone.loads, seen.at(-1)[1] === "way out"); heal(); world.cut(); await ready();
  world.site = "hang"; seen = await open(12); check("the site itself never answers", seen, phone.loads, seen.at(-1)[1] === "way out"); heal(); world.cut(); console.log("");

  console.log("4. Session ended, network cut, network back");
  await ready(); await phone.endSession();
  seen = await open(8, ["page"]); check("session ended, all else well: renewed without a word", seen, phone.loads, seen.at(-1)[1] === "page");
  await phone.endSession(); world.db = "hang"; seen = await open(12); check("session ended and Supabase silent", seen, phone.loads, seen.at(-1)[1] === "way out"); heal(); world.cut();
  await ready(); await phone.endSession(); world.site = world.db = "down"; world.cut();
  seen = await open(9); check("session ended and network cut", seen, phone.loads, seen.at(-1)[1] === "way out"); await phone.picture("no-network");
  heal(); loads = phone.loads; phone.at = Date.now(); await phone.run(`window.dispatchEvent(new Event("online"))`);
  seen = await phone.watch(9, ["page"]); check("network back: opens by itself", seen, phone.loads - loads, seen.at(-1)[1] === "page", 2);
  world.site = world.db = "down"; world.cut(); await open(3); loads = phone.loads; phone.at = Date.now();
  for (let i = 0; i < 10; i++) { await phone.run(`window.dispatchEvent(new Event("online"))`, 800); await sleep(500); }
  seen = await phone.watch(4); check("network coming and going 10 times", seen, phone.loads - loads, seen.at(-1)[1] === "way out", 2); heal(); world.cut();
  await ready(); await phone.endSession(false); seen = await open(9); check("session ended for good", seen, phone.loads, seen.at(-1)[1] === "sign in"); console.log("");

  console.log("5. A fault in the JavaScript at startup");
  await phone.signIn(); await ready();
  const clean = async () => { await phone.run(`caches.keys().then(l=>Promise.all(l.map(n=>caches.delete(n))))`); await phone.send("Network.clearBrowserCache", {}, phone.session); };
  await clean(); world.script = "broken"; seen = await open(10); check("every script fails", seen, phone.loads, seen.at(-1)[1] === "way out"); await phone.picture("script-fault");
  heal(); await clean(); await phone.tap("/Réessayer|Try again/"); phone.at = Date.now(); loads = phone.loads;
  seen = await phone.watch(8, ["page"]); check("“Try again” after the fault is corrected", seen, phone.loads - loads, seen.at(-1)[1] === "page");
  await ready(); await clean(); world.script = "hang"; seen = await open(12); check("the scripts never arrive", seen, phone.loads, seen.at(-1)[1] === "way out"); heal(); world.cut(); console.log("");

  console.log("6. The worker switched off from a distance");
  await ready(); world.app = off; world.cut();
  seen = await open(6); check("first opening after the switch", seen, phone.loads, at(seen, ["page"]) < 8); await sleep(1500);
  seen = await open(6); now = await phone.workers();
  check("from then on, no start screen and nothing kept", seen, phone.loads, !seen.some(([, n]) => n === "logo") && now.caches.length === 0 && now.workers.length === 1);
  console.log("      state: ", JSON.stringify(now));
} catch (e) { results.push(false); console.log("STOPPED", e); } finally {
  const bad = results.filter((r) => !r).length;
  console.log(`\n${results.length - bad} of ${results.length} passed`);
  await stop(); process.exit(bad ? 1 : 0);
}
