/** TEST ONLY. Drives the real Microsoft Edge for the journeys of tests/edge: open a page, tap, type, measure, take a picture. */
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export async function openEdge({ site = "http://localhost:3210", out = "", port = 9334 } = {}) {
  if (out) mkdirSync(out, { recursive: true });
  const results = [], errors = [], asked = [], waiting = new Map();
  const edge = spawn("C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", ["--headless=new", `--remote-debugging-port=${port}`, `--user-data-dir=${mkdtempSync(join(tmpdir(), "edge-"))}`, "--no-first-run", "--hide-scrollbars", "about:blank"], { stdio: "ignore" });
  let socket, n = 0;
  for (let i = 0; !socket && i < 40; i++) { await sleep(250); try { const [tab] = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).filter((t) => t.type === "page"); socket = new WebSocket(tab.webSocketDebuggerUrl); } catch { /* still starting */ } }
  await new Promise((r) => socket.addEventListener("open", r));
  socket.addEventListener("message", (m) => { const d = JSON.parse(m.data); if (d.id) { waiting.get(d.id)?.(d.result ?? d.error); waiting.delete(d.id); } else if (d.method === "Runtime.exceptionThrown") errors.push(d.params.exceptionDetails.exception?.description?.split("\n")[0] ?? d.params.exceptionDetails.text); else if (d.method === "Network.requestWillBeSent") asked.push(d.params.request.url); });
  const send = (method, params = {}) => new Promise((r) => { waiting.set(++n, r); socket.send(JSON.stringify({ id: n, method, params })); });
  const run = async (code) => { const r = await send("Runtime.evaluate", { expression: `(async()=>{${code}})()`, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description); return r.result.value; };
  const until = async (test, seconds = 12) => { for (let i = 0; i < seconds * 5; i++) { if (await run(`return !!(${test})`).catch(() => false)) return true; await sleep(200); } return false; };
  const shot = async (name, clip) => { if (!out) return; const { data } = await send("Page.captureScreenshot", { format: "png", ...(clip && { captureBeyondViewport: true, clip: { x: 0, y: 0, scale: 1, ...clip } }) }); writeFileSync(join(out, `${name}.png`), Buffer.from(data, "base64")); };
  for (const d of ["Page", "Runtime", "Network", "DOM"]) await send(`${d}.enable`);
  return {
    send, run, until, shot, errors, asked, results,
    check: (name, ok, detail = "") => { results.push(!!ok); console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail === "" ? "" : `  (${detail})`}`); },
    size: (width, height = width < 800 ? 844 : 800) => send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: width < 800 ? 2 : 1.5, mobile: width < 800 }),
    go: async (path, ready = "document.readyState==='complete'") => { await send("Page.navigate", { url: site + path }); await sleep(300); await until(ready); await sleep(600); },
    type: (name, value) => run(`const i=document.querySelector('input[name="${name}"]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(i,${JSON.stringify(value)});i.dispatchEvent(new Event("input",{bubbles:true}))`),
    tap: (text) => run(`[...document.querySelectorAll("button,a")].find(x=>x.textContent.trim()===${JSON.stringify(text)}&&x.offsetParent).click()`),
    /** A real touch of the mouse: some things, like a video with sound, refuse a tap made by a script. */
    press: async (selector) => { const { x, y } = await run(`const r=document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2}`); for (const type of ["mousePressed", "mouseReleased"]) await send("Input.dispatchMouseEvent", { type, x, y, button: "left", clickCount: 1 }); },
    text: () => run(`return document.body.innerText.replace(/[\\u00a0\\u202f]/g," ")`),
    files: async (selector, paths) => { const { root } = await send("DOM.getDocument"), { nodeId } = await send("DOM.querySelector", { nodeId: root.nodeId, selector }); await send("DOM.setFileInputFiles", { nodeId, files: paths }); },
    close: () => { socket.close(); edge.kill(); },
  };
}
