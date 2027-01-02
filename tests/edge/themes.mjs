/**
 * TEST ONLY, by hand. Pêche with the Choice page, Bazar with the Demonstration page, an orange and a white product, in the real Edge:
 *   node tests/support/dev.mjs --built --no-owner      then      PICTURES=dir node tests/edge/themes.mjs <folder from scripts/theme-art.mjs>
 */
import { spawnSync } from "node:child_process";
import { createClient } from "@supabase/supabase-js";
import { contrast } from "../../src/lib/themes/registry.ts";
import { openEdge, sleep } from "../support/edge.mjs";

const art = process.argv[2], seed = spawnSync(process.execPath, ["tests/support/themes-demo.mjs", art], { encoding: "utf8" });
if (seed.status) throw new Error(seed.stderr);
console.log(seed.stdout.trim());
const e = await openEdge({ out: process.env.PICTURES }), { run, go, size, check, until, text, tap, type, shot } = e;
const long = async (name) => { const h = await run(`window.scrollTo(0,0);for(const i of document.images)i.loading="eager";await Promise.all([...document.images].map(i=>i.decode().catch(()=>0)));return document.querySelector(".t-landing").getBoundingClientRect().height`); await shot(name, { width: 390, height: Math.ceil(h) }); return h; };
const hex = (c) => `#${c.match(/\d+/g).slice(0, 3).map((x) => Number(x).toString(16).padStart(2, "0")).join("")}`;
/** The button's text against both ends of its colour. */
const button = async () => { const s = await run(`const b=document.querySelector(".t-landing .t-btn"),c=getComputedStyle(b);return {ink:c.color,back:c.backgroundImage.match(/rgb\\([^)]*\\)/g)}`); return { ink: hex(s.ink), back: s.back.map(hex), least: Math.min(...s.back.map((b) => contrast(hex(s.ink), hex(b)))) }; };

try {
  const pages = ["/s/peche", "/s/peche/products/rouge-a-levres", "/s/peche/cart", "/p/rouge-choix", "/s/bazar", "/s/bazar/products/casque-audio", "/p/mixeur-demo", "/p/enceinte-orange", "/p/lampe-blanche"], wide = [], small = [];
  for (const width of [320, 390, 1280]) { await size(width); for (const p of pages) { await go(p); if (await run(`return document.documentElement.scrollWidth>innerWidth`)) wide.push(`${p} at ${width}`); if (width === 390) { const s = await run(`return [...document.querySelectorAll("a,button,summary,label")].filter(x=>{const r=x.getBoundingClientRect();return r.width&&r.height&&!x.closest("[inert],.t-dots,.t-field,.t-dots")&&!(x.tagName==="LABEL"&&!x.querySelector("input"))&&r.height<44}).map(x=>(x.ariaLabel||x.textContent).trim().slice(0,24)).slice(0,3)`); if (s.length) small.push(`${p}: ${s.join(", ")}`); } } }
  check("no page is wider than its screen at 320, 390 and 1280", !wide.length, wide.join(", "));
  check("everything to touch is at least 44 pixels high", !small.length, small.join(" | "));

  await size(390);
  await go("/s/peche"); await shot("peche-accueil"); await run("window.scrollTo(0,560)"); await sleep(400); await shot("peche-accueil-2");
  check("Pêche has its own letters for titles", /Fraunces/.test(await run(`return getComputedStyle(document.querySelector(".t-title")).fontFamily`)));
  await go("/s/peche/products/rouge-a-levres"); await shot("peche-produit");
  await run(`const q=[...document.querySelectorAll("fieldset")].at(-1);q.querySelectorAll("input")[1].click()`); await sleep(300); await tap("Choisir chaque pièce"); await sleep(300);
  check("each piece has its own colour dots", await run(`return document.querySelectorAll(".t-dot").length===6`));
  await run(`document.querySelectorAll(".t-dot input")[5].click();window.scrollTo(0,520)`); await sleep(900); await shot("peche-produit-2");
  check("two different pieces keep the offer", /2 rouges\s+179 DH/.test(await text()));

  await go("/p/rouge-choix"); check("a photo kept whole is never cropped", await run(`const i=document.querySelector("[data-part=hero] img"),r=i.getBoundingClientRect();return Math.abs(r.width/r.height-i.naturalWidth/i.naturalHeight)<0.02&&r.width>250`)); let h = await long("choix-entiere");
  check("the Choice page is 5 screens at most", h <= 4220, `${Math.round(h)} px, ${(h / 844).toFixed(1)} screens, no review yet`);
  const before = await run(`return getComputedStyle(document.querySelector(".t-landing")).getPropertyValue("--t-strong")`);
  await run(`[...document.querySelectorAll("input[name=choice-color]")].find(i=>i.value==="Terre").click()`); await sleep(600);
  const after = await run(`return getComputedStyle(document.querySelector(".t-landing")).getPropertyValue("--t-strong")`);
  check("the page takes the colour of the choice", before !== after, `${before} then ${after}`);
  check("the words follow the choice", /Discret, proche d’un brun chaud/.test(await text()) && !/Pour tous les jours, même/.test(await text()));
  await run(`document.querySelector("[data-part=choice]").scrollIntoView()`); await sleep(400); await shot("choix-terre");
  check("the shade is asked once: below, only the finish and how many", await run(`return !/Teinte/.test(document.querySelector("[data-part=offers]").innerText)&&/Fini/.test(document.querySelector("[data-part=offers]").innerText)`));
  await tap("Oui, je veux celui-là"); await until(`document.querySelector("[role=dialog] input[name=name]")`); await sleep(500);
  check("every button opens the form, with the chosen shade", /Terre \/ Mat/.test(await run(`return document.querySelector("[role=dialog]").innerText`)));
  check("nothing extra is ticked", await run(`return !document.querySelector("[role=dialog] input[type=checkbox]:checked")`));
  await run(`const d=document.querySelector("[role=dialog]");for(const [k,v] of [["name","Awa Essai"],["phone","0612345678"],["city","Casablanca"],["address","Maarif"],["place","Casablanca, Maarif"]]){const i=d.querySelector('input[name="'+k+'"]');if(!i)continue;Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(i,v);i.dispatchEvent(new Event("input",{bubbles:true}))}`); await sleep(300);
  await run(`document.querySelector("[role=dialog] form").requestSubmit()`);
  check("the order is recorded, in the page’s own voice", await until(`/Commande enregistrée/.test(document.body.innerText)&&/Je vous appelle/.test(document.body.innerText)`));
  const db = createClient("http://127.0.0.1:54399", "local-anon-key", { auth: { persistSession: false } }); await db.auth.signInWithPassword({ email: "owner@test.local", password: "local-test-only" });
  const { data: [line] } = await db.from("order_items").select("*").eq("product_id", "20000000-0000-4000-8000-000000000011").order("id", { ascending: false }).limit(1);
  check("with the right shade and price", /Terre/.test(JSON.stringify(line)) && Number(line.line_total) === 99, line && `${line.line_total}`);

  await go("/s/bazar"); await shot("bazar-accueil"); await run("window.scrollTo(0,560)"); await sleep(400); await shot("bazar-accueil-2");
  check("Bazar says it first: pay when you receive", /Payez seulement quand vous recevez/.test(await text()));
  await go("/s/bazar/products/casque-audio"); await shot("bazar-produit"); await run("window.scrollTo(0,420)"); await sleep(400); await shot("bazar-produit-2");
  check("colours are dots, with the chosen name written", await run(`return document.querySelectorAll(".t-dot").length===3`) && /Couleur : Bleu nuit/.test(await text()));

  e.asked.length = 0; await go("/p/mixeur-demo"); h = await long("demo-entiere");
  check("the Demonstration page is 5 screens at most", h <= 4220, `${Math.round(h)} px, ${(h / 844).toFixed(1)} screens, no review yet`);
  check("the video is not downloaded before someone asks", !e.asked.some((u) => u.includes("store-videos")));
  check("what is in the parcel is visible, not folded", await run(`const b=document.querySelector("[data-part=box]");return /câble USB/.test(b.innerText)&&!b.querySelector("details")`));
  await run(`document.querySelector("[data-clip]").scrollIntoView({block:"center"})`); await sleep(300); await e.press("[data-clip]");
  check("one tap and the video plays", await until(`(()=>{const v=document.querySelector(".t-landing video");return v&&v.currentTime>0.3&&v.videoWidth>0})()`)); await sleep(900); await shot("demo-video");

  for (const [slug, name] of [["enceinte-orange", "orange"], ["lampe-blanche", "blanc"]]) {
    await go(`/p/${slug}`); h = await long(`${name}-entiere`); const b = await button();
    check(`${name}: the page agrees with its product, and is 5 screens at most`, /Avec celle-ci/.test(await text()) && /je veux la mienne/.test(await text()) && /je la commande/.test(await text()) && h <= 4220, `${Math.round(h)} px, ${(h / 844).toFixed(1)} screens`);
    check(`${name}: the button is readable`, b.least >= 4.5, `${b.ink} on ${b.back.join(" and ")}, ${b.least.toFixed(1)}`); await shot(`${name}-haut`);
  }
  await size(1280); for (const p of ["/s/peche", "/s/bazar", "/p/rouge-choix", "/p/mixeur-demo"]) { await go(p); await shot(`ordi${p.replaceAll("/", "-")}`); }

  // The merchant's side: the model is suggested, the page is made, and a video goes in from the phone.
  await size(390); await go("/sign-in"); await run(`await fetch("/api/auth/sign-in",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({email:"owner@test.local",password:"local-test-only"})});localStorage.setItem("storavid-language","fr")`);
  const gen = (p, s) => `/landing-pages/generate?product=20000000-0000-4000-8000-0000000000${p}&store=20000000-0000-4000-8000-00000000000${s}`;
  await go(gen("21", "2"), `document.querySelector("#g-model")`); await sleep(500);
  check("three colours with photos: Choice is suggested, in the shop’s style", await run(`return document.querySelector("#g-model").value+document.querySelector("#g-style").value`) === "choixbazar"); await shot("generer-modele");
  await go(gen("23", "2"), `document.querySelector("#g-model")`); await sleep(500);
  check("one version: Routine is suggested", await run(`return document.querySelector("#g-model").value`) === "routine");
  await run(`const s=document.querySelector("#g-model");Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,"value").set.call(s,"demonstration");s.dispatchEvent(new Event("change",{bubbles:true}))`); await sleep(200);
  await tap("Le faire moi-même").catch(() => tap("Remplir moi-même")); await until(`/brouillon est enregistré/i.test(document.body.innerText)`, 20);
  const { data: [made] } = await db.from("landing_pages").select("*").eq("product_id", "20000000-0000-4000-8000-000000000023");
  check("the draft has the chosen model", made?.template === "demonstration" && made.blocks.some((b) => b.type === "box"), made?.template);
  await size(1280); await go(`/landing-pages/${made.id}`, `document.querySelector("input[type=file][accept*=mp4]")`); await e.files("input[type=file][accept*=mp4]", [`${art}/demo.mp4`]);
  check("a video is added from the merchant’s device, with its first picture and its length", await until(`/Changer la vidéo/.test(document.body.textContent)&&/0:11/.test(document.body.textContent)`, 20));
  check("no script error on any screen", !e.errors.length, e.errors.slice(0, 3).join(" | "));
} finally { e.close(); }
console.log(`${e.results.filter(Boolean).length} of ${e.results.length}`);
process.exit(e.results.every(Boolean) ? 0 : 1);
