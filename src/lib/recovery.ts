import { MARK } from "./mark.ts";

/**
 * The way out when STORAVID cannot open: a screen with "Try again" and "Sign in again", never a blank one.
 * It is written as plain code inside the page itself, because it must work when nothing else has loaded.
 * It is used by the merchant pages (WATCH), by the start screen of the service worker, and by proxy.ts.
 */

/** No wait for a page, or for what it shows, goes past this without a way out. */
export const PATIENCE = 8000;

// Kept to what every browser of the last ten years reads. `window.storavid` is also used by components/layout/app-boundary.
const TOOLS = `(function(){if(window.storavid)return;var d=document,box=null,why="";
function read(k){try{return sessionStorage.getItem(k)}catch(e){return null}}
function write(k,v){try{sessionStorage.setItem(k,v)}catch(e){}}
var fr;try{fr=localStorage.getItem("storavid-language")}catch(e){}fr=fr?fr==="fr":/^fr/i.test(navigator.language||"");
var words=fr?{slow:"STORAVID met trop de temps à répondre.",off:"Pas de connexion Internet.",bad:"STORAVID n’a pas pu s’ouvrir.",note:"Vos données sont en sécurité.",again:"Réessayer",sign:"Se reconnecter"}
:{slow:"STORAVID is taking too long to answer.",off:"No internet connection.",bad:"STORAVID could not open.",note:"Your data is safe.",again:"Try again",sign:"Sign in again"};
function once(k,ms){var t=+read(k)||0;if(Date.now()-t<ms)return false;write(k,Date.now());return !!read(k)}
function reload(){write("storavid-start","");if(window.stop)window.stop();location.reload()}
function clean(){var done=window.caches?caches.keys().then(function(l){return Promise.all(l.map(function(n){return caches.delete(n)}))}).then(function(){return caches.open("storavid-aside")}).then(function(c){return c.put("/aside",new Response(String(Date.now())))}):Promise.resolve();
return Promise.race([done,new Promise(function(r){setTimeout(r,1500)})]).catch(function(){})}
function again(){var n=(+read("storavid-tries")||0)+1;write("storavid-tries",n);if(n>1)clean().then(reload);else reload()}
function sign(){d.cookie.split("; ").forEach(function(c){var n=c.split("=")[0];if(/^sb-.*-auth-token/.test(n))d.cookie=n+"=; path=/; max-age=0"});if(window.stop)window.stop();location.replace("/sign-in")}
function button(t,f,gold){var b=d.createElement("button");b.type="button";b.textContent=t;b.onclick=f;b.style.cssText="display:block;width:100%;min-height:48px;margin-top:12px;border-radius:999px;cursor:pointer;font-family:inherit;font-size:16px;font-weight:600;"+(gold?"border:0;background:${MARK.tile};color:${MARK.ink}":"border:1px solid rgba(255,255,255,.46);background:transparent;color:#f4f1ea");return b}
function show(w){if(navigator.onLine===false)w="off";if(box&&(why===w||why==="bad"&&w==="slow"))return;hide();why=w;box=d.createElement("div");box.setAttribute("data-recover",w);box.setAttribute("role","alertdialog");box.setAttribute("aria-label",words[w]);
box.style.cssText="position:fixed;top:0;right:0;bottom:0;left:0;z-index:2147483647;display:flex;align-items:center;justify-content:center;padding:24px;background:${MARK.night};color:#f4f1ea;font-family:Inter,-apple-system,system-ui,sans-serif;text-align:center";
var i=d.createElement("div");i.style.cssText="width:100%;max-width:320px";var m=d.createElement("div");m.textContent="S.";m.setAttribute("aria-hidden","true");m.style.cssText="width:64px;height:64px;margin:0 auto 20px;border-radius:16px;display:flex;align-items:center;justify-content:center;background:${MARK.tile};color:${MARK.ink};font-weight:700;font-size:32px";
var p=d.createElement("p");p.textContent=words[w];p.style.cssText="margin:0;font-size:18px;font-weight:600;line-height:1.35";var q=d.createElement("p");q.textContent=words.note;q.style.cssText="margin:8px 0 12px;font-size:14px;color:#b9c1d6";
i.appendChild(m);i.appendChild(p);i.appendChild(q);i.appendChild(button(words.again,again,true));i.appendChild(button(words.sign,sign,false));box.appendChild(i);(d.body||d.documentElement).appendChild(box)}
function hide(){if(box&&box.parentNode)box.parentNode.removeChild(box);box=null;why=""}
/* A file of this version is gone because a newer one was published: load the newer one, a single time. */
function missing(){if(once("storavid-newer",60000))reload();else show("bad")}
/* Back online: one reload, and not again within 15 seconds if the network keeps coming and going. */
window.addEventListener("online",function(){if(box&&once("storavid-online",15000))setTimeout(reload,300)});
window.storavid={show:show,hide:hide,missing:missing,read:read,write:write,ready:false,lost:function(e){return /ChunkLoadError|Loading (css )?chunk|Failed to load chunk|dynamically imported module|module script failed/i.test(String(e&&(e.name+" "+e.message)))}}})();`;

/** Inside every merchant page, before its own code. Counts time only while the page is awake, so a phone coming back from sleep is not blamed. */
export const WATCH = `${TOOLS}(function(){var s=window.storavid,began=+s.read("storavid-start")||0,gone=began?Date.now()-began:performance.now();s.write("storavid-start","");
var spent=gone<20000?gone:0,last=performance.now();
function waiting(){return !s.ready||!!document.querySelector("main [data-skeleton]")}
setInterval(function(){var now=performance.now(),step=Math.min(now-last,1000);last=now;if(document.querySelector("[data-failed]"))return;if(!waiting()){spent=0;s.hide();s.write("storavid-tries","");return}spent+=step;if(spent>=${PATIENCE - 300})s.show("slow")},250);
window.addEventListener("error",function(e){var t=e.target;if(t&&t!==window){if(/\\/_next\\/static\\//.test(t.src||t.href||"")&&/SCRIPT|LINK/.test(t.tagName))s.missing();return}
if(!s.ready)setTimeout(function(){if(!s.ready)s.show("bad")},1000)},true);
window.addEventListener("unhandledrejection",function(e){if(s.lost(e.reason))s.missing()})})();`;

/** A whole page that needs nothing else. "start" shows the logo and asks for the real page; "stuck" shows the way out at once. */
export const standalone = (mode: "start" | "stuck") => `<!doctype html><html lang="en" style="background:${MARK.night}"><head><meta charset="utf-8"><title>STORAVID</title>
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="${MARK.night}"><meta name="robots" content="noindex">
<meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-status-bar-style" content="black"></head>
<body style="margin:0;height:100vh;height:100dvh;display:grid;place-items:center;background:${MARK.night}"><div data-splash role="img" aria-label="STORAVID"
style="width:80px;height:80px;border-radius:20px;display:grid;place-items:center;background:${MARK.tile};color:${MARK.ink};font:700 40px/1 Inter,-apple-system,system-ui,sans-serif">S.</div>
<script>${TOOLS}${mode === "start"
    ? `(function(){var s=window.storavid,t=+s.read("storavid-start")||0;if(t&&Date.now()-t<15000)return s.show("bad");s.write("storavid-start",Date.now());
if(navigator.onLine===false)return s.show("off");setTimeout(function(){s.show("slow")},${PATIENCE - 500});requestAnimationFrame(function(){setTimeout(function(){location.reload()},0)})})()`
    : `window.storavid.show("slow")`}</script></body></html>`;
