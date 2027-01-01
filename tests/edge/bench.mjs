/**
 * TEST ONLY. Opens the built app in Microsoft Edge (own empty profile, no window) and records what the screen shows over time.
 * Nothing here can reach the production site or database: both are replaced by stand-ins on this computer.
 */
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import http from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ANON_KEY, OWNER, SERVICE_KEY, startLocalSupabase, tokenFor } from "../support/local-supabase.ts";

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const EDGE = process.env.EDGE ?? "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const SITE = 3298, DB = 54399;
export const ORIGIN = `http://127.0.0.1:${SITE}`;

/** What stands between the phone and the world. */
export const world = { app: 0, site: "ok", db: "ok", script: "ok", asked: [] };
const opened = [];

function gate(port, to, mode) {
  const sockets = new Set();
  const server = http.createServer((q, r) => {
    world.asked.push(`${port === DB ? "db" : "site"} ${q.url}`);
    const now = mode(q);
    if (now === "gone") { r.writeHead(404, { "content-type": "text/html" }); return r.end("<html>Not found</html>"); }
    if (now === "down") return q.socket.destroy();
    if (now === "hang") return; // never answers
    const p = http.request({ host: "127.0.0.1", port: to(), path: q.url, method: q.method, headers: { ...q.headers, "accept-encoding": "identity" } }, (a) => {
      if (now !== "broken") { r.writeHead(a.statusCode, a.headers); return a.pipe(r); }
      const headers = { ...a.headers }; delete headers["content-length"];
      r.writeHead(a.statusCode, headers); r.write('throw new Error("startup fault, put here by the test");\n'); a.pipe(r);
    });
    p.on("error", () => r.destroy());
    q.pipe(p);
  });
  server.on("connection", (s) => { sockets.add(s); s.on("close", () => sockets.delete(s)); });
  server.listen(port, "127.0.0.1");
  opened.push(() => { server.close(); sockets.forEach((s) => s.destroy()); });
  return () => sockets.forEach((s) => s.destroy());
}

/** Starts one built version; `off` builds are made with SERVICE_WORKER=off. */
export async function startVersion(dir, port, from) {
  const app = spawn(process.execPath, [join(from, "node_modules/next/dist/bin/next"), "start", "-p", String(port)], {
    cwd: dir, stdio: "ignore",
    env: { ...process.env, NEXT_PUBLIC_SUPABASE_URL: `http://127.0.0.1:${DB}`, NEXT_PUBLIC_SUPABASE_ANON_KEY: ANON_KEY, SUPABASE_SERVICE_ROLE_KEY: SERVICE_KEY, OWNER_USER_ID: OWNER.id, GEMINI_API_KEY: "" },
  });
  opened.push(() => app.kill());
  for (let i = 0; i < 120; i++) { if (await fetch(`http://127.0.0.1:${port}/terms`).then((r) => r.ok, () => false)) return port; await sleep(250); }
  throw new Error(`${dir} did not start`);
}

export async function startWorld() {
  const supabase = await startLocalSupabase(54397);
  opened.push(() => supabase.stop());
  const cut = [gate(SITE, () => world.app, (q) => (/\/_next\/static\/.*\.js/.test(q.url) && world.script !== "ok" ? world.script : world.site === "gone" ? (/\/_next\/static\//.test(q.url) ? "gone" : "ok") : world.site)), gate(DB, () => 54397, () => world.db)];
  world.cut = () => cut.forEach((c) => c());
  return supabase;
}

/** What a person would say is on the screen. */
const LOOK = `(() => {
  const shown = (e) => e && e.getClientRects().length > 0;
  const d = document, main = d.querySelector("main"), text = (d.body?.innerText ?? "").trim();
  if (shown(d.querySelector("[data-recover] button"))) return "way out";
  if (shown(d.querySelector("[data-splash]"))) return "logo";
  if (/couldn.t load/i.test(text)) return "plain error";
  if (location.pathname === "/sign-in" && shown(d.querySelector("[name=password]"))) return "sign in";
  if (main?.querySelector("[role=status] .animate-pulse, [data-skeleton]")) return "outline";
  if (main && text) return "page";
  return text ? "other" : "white";
})()`;

export class Phone {
  static async start() {
    const profile = mkdtempSync(join(tmpdir(), "storavid-edge-"));
    const edge = spawn(EDGE, ["--headless=new", "--remote-debugging-port=9377", `--user-data-dir=${profile}`, "--no-first-run", "--no-default-browser-check", "--disable-sync", "--window-size=390,844", "about:blank"], { stdio: "ignore" });
    opened.push(async () => { edge.kill(); await sleep(800); try { rmSync(profile, { recursive: true, force: true }); } catch { /* Edge lets go of it later */ } });
    let info;
    for (let i = 0; i < 60 && !info; i++) { info = await fetch("http://127.0.0.1:9377/json/version").then((r) => r.json(), () => null); await sleep(200); }
    const phone = new Phone();
    phone.socket = new WebSocket(info.webSocketDebuggerUrl);
    await new Promise((r) => { phone.socket.onopen = r; });
    phone.waiting = new Map(); phone.id = 0; phone.version = info.Browser; phone.loads = 0; phone.faults = [];
    phone.socket.onmessage = ({ data }) => {
      const m = JSON.parse(data);
      if (m.id) { phone.waiting.get(m.id)?.(m); phone.waiting.delete(m.id); return; }
      if (m.method === "Page.frameNavigated" && m.sessionId === phone.session && !m.params.frame.parentId) phone.loads++;
      if (m.method === "Runtime.exceptionThrown") phone.faults.push(m.params.exceptionDetails.exception?.description?.split("\n")[0]);
    };
    await phone.send("Target.setDiscoverTargets", { discover: true });
    return phone;
  }
  send(method, params = {}, session = undefined, ms = 4000) {
    const id = ++this.id;
    this.socket.send(JSON.stringify({ id, method, params, sessionId: session }));
    return Promise.race([new Promise((r) => this.waiting.set(id, (m) => r(m.result ?? { error: m.error }))), sleep(ms).then(() => ({ late: true }))]);
  }
  /** Closes the app, then taps its icon: nothing of it is open when the page is asked for. */
  async launch(path = "/") {
    const { targetInfos } = await this.send("Target.getTargets");
    const keep = (await this.send("Target.createTarget", { url: "about:blank" })).targetId;
    for (const t of targetInfos) if (t.type === "page") await this.send("Target.closeTarget", { targetId: t.targetId });
    await sleep(400);
    this.session = (await this.send("Target.attachToTarget", { targetId: keep, flatten: true })).sessionId;
    for (const m of ["Page.enable", "Runtime.enable", "Network.enable"]) await this.send(m, {}, this.session);
    await this.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true }, this.session);
    await this.send("Page.addScriptToEvaluateOnNewDocument", { source: 'try{localStorage.getItem("storavid-language")||localStorage.setItem("storavid-language","fr")}catch(e){}' }, this.session);
    this.loads = 0; this.faults = []; world.asked = [];
    this.at = Date.now();
    void this.send("Page.navigate", { url: ORIGIN + path }, this.session, 60_000);
  }
  async run(code, ms = 4000, wait = true) {
    const answer = await this.send("Runtime.evaluate", { expression: code, awaitPromise: wait, returnByValue: true }, this.session, ms);
    return answer.late ? undefined : answer.result?.value;
  }
  /** Watches for `seconds`, and returns each change of the screen with its time. */
  async watch(seconds, until) {
    const seen = [];
    const end = Date.now() + seconds * 1000;
    while (Date.now() < end) {
      const now = (await this.run(LOOK, 1000, false)) ?? "frozen";
      if (seen.at(-1)?.[1] !== now) seen.push([((Date.now() - this.at) / 1000).toFixed(1), now]);
      if (until && until.includes(now)) break;
      await sleep(100);
    }
    return seen;
  }
  tap(name) { return this.run(`(()=>{const b=[...document.querySelectorAll("button,a")].find(x=>${name}.test(x.textContent)&&x.getClientRects().length);b?.click();return !!b})()`); }
  offline(off) { return this.send("Network.emulateNetworkConditions", { offline: off, latency: 0, downloadThroughput: -1, uploadThroughput: -1 }, this.session); }
  async picture(name) {
    const shot = await this.send("Page.captureScreenshot", { format: "png" }, this.session, 8000);
    if (shot.data && process.env.PICTURES) { mkdirSync(process.env.PICTURES, { recursive: true }); writeFileSync(join(process.env.PICTURES, `${name}.png`), Buffer.from(shot.data, "base64")); }
  }
  async signIn() {
    await this.launch("/sign-in"); await this.watch(10, ["sign in"]);
    return this.run(`fetch("/api/auth/sign-in",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({email:"owner@test.local",password:"local-test-only"})}).then(r=>r.status)`, 8000);
  }
  /** The session as it is after a night without opening the app. */
  endSession(renewable = true) {
    const token = tokenFor(OWNER.id, OWNER.email, -3600);
    return this.run(`(()=>{const c=document.cookie.split("; ").filter(x=>/^sb-.*auth-token/.test(x));const name=c[0].split("=")[0].replace(/\\.\\d+$/,"");
      const raw=c.map(x=>x.slice(x.indexOf("=")+1)).join("").replace(/^base64-/,"");const s=JSON.parse(decodeURIComponent(escape(atob(raw.replace(/-/g,"+").replace(/_/g,"/")))));
      s.access_token=${JSON.stringify(token)};s.expires_at=Math.floor(Date.now()/1000)-3600;s.expires_in=-3600;${renewable ? "" : 's.refresh_token="gone";'}
      c.forEach(x=>document.cookie=x.split("=")[0]+"=; path=/; max-age=0");document.cookie=name+"=base64-"+btoa(unescape(encodeURIComponent(JSON.stringify(s)))).replace(/\\+/g,"-").replace(/\\//g,"_").replace(/=+$/,"")+"; path=/; max-age=900000";return name})()`);
  }
  workers() { return this.run(`navigator.serviceWorker.getRegistrations().then(l=>Promise.all(l.map(async r=>(r.active?.state??"none")))).then(async s=>({workers:s,caches:await caches.keys()}))`); }
}

export const tell = (seen) => seen.map(([t, s]) => `${t}s ${s}`).join(" → ");
export async function stop() { for (const close of opened.reverse()) await close(); }
