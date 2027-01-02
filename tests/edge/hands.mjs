/** TEST ONLY. Presses, types and reads on the page that is open in Edge, always in the window in front. */
import { sleep } from "./bench.mjs";

const TOOLS = `const see=e=>e.getClientRects().length>0;const root=()=>[...document.querySelectorAll("[role=dialog],[role=alertdialog]")].filter(see).at(-1)||document.querySelector("main");
const text=()=>document.body.innerText.replace(/\\u202f|\\u00a0/g," ");
const tap=(t,within)=>{const box=within?[...document.querySelectorAll("main li,main [class*=rounded-card]")].filter(e=>see(e)&&within.test(e.innerText)&&[...e.querySelectorAll("button,a")].some(b=>t.test(b.innerText))).at(-1):root();const b=[...(box?.querySelectorAll("button,a")??[])].find(e=>see(e)&&!e.disabled&&t.test(e.innerText.replace(/\\u00a0/g," ").trim()));if(!b)return "nothing to tap "+t;b.click();return "ok"};
const put=(id,v)=>{const e=document.getElementById(id);if(!e)return "no field "+id;const P=e.tagName==="SELECT"?HTMLSelectElement:HTMLInputElement;if(e.tagName==="SELECT"){const o=[...e.options].find(o=>o.value===v||o.text===v);if(!o||o.disabled)return "no choice "+v;v=o.value}Object.getOwnPropertyDescriptor(P.prototype,"value").set.call(e,v);e.dispatchEvent(new Event(e.tagName==="SELECT"?"change":"input",{bubbles:true}));return "ok"};`;
export function hands(phone) {
  const page = (code) => phone().run(`(()=>{${TOOLS}return (${code})})()`, 8000);
  const must = async (code) => { let r; for (let i = 0; i < 25; i++) { r = await page(code); if (r === "ok") { await sleep(300); return; } await sleep(200); } throw new Error(`${r}: ${(await page("text()"))?.slice(0, 600)}`); };
  const tap = (t, within) => must(`tap(${t}${within ? `,${within}` : ""})`);
  const put = (id, v) => must(`put(${JSON.stringify(id)},${JSON.stringify(v)})`);
  /** A button by the name a screen reader says, only if it can be seen. */
  const button = (label) => must(`(()=>{const b=[...root().querySelectorAll("button")].find(b=>see(b)&&b.getAttribute("aria-label")?.replace(/\\u00a0/g," ")===${JSON.stringify(label)});if(!b||b.disabled)return "no button ${label}";b.click();return "ok"})()`);
  const windows = () => page(`[...document.querySelectorAll("[role=dialog],[role=alertdialog]")].filter(see).length`);
  const language = (v) => must(`(()=>{const e=root().querySelector("[data-status-language]");if(!e||!see(e))return "no language choice";return put(e.id,${JSON.stringify(v)})})()`);
  const shows = async (what, seconds = 10) => { for (let i = 0; i < seconds * 5; i++) { if (await page(`${what}.test(text())`)) return true; await sleep(200); } return false; };
  return { page, must, tap, put, button, windows, language, shows };
}
