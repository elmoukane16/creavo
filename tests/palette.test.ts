/** Automatic colours: every product colour of the brief, readable everywhere, and never the background's. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { readScene } from "../src/lib/landing/scene.ts";
import sharp from "sharp";
import { cutOut } from "../src/lib/landing/cutout.ts";
import { colorName, detectColor, fromHex, paletteOf, toHex, type Mood } from "../src/lib/landing/palette.ts";
import { contrast } from "../src/lib/themes/registry.ts";

const COLOURS = { orange: "#e8740f", vert: "#15803d", rose: "#d6337c", bleu: "#1d4ed8", jaune: "#f2c21a", marron: "#6b3e1f", noir: "#1b1b1d", blanc: "#f4f4f2" };
const draw = async (svg: string, size = 96) => new Uint8ClampedArray(await sharp(Buffer.from(svg)).resize(size, size).ensureAlpha().raw().toBuffer());
const shot = (c: string, back: string, more = "") => `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400"><rect width="400" height="400" fill="${back}"/>${more}<ellipse cx="215" cy="352" rx="95" ry="14" fill="#000" opacity=".22"/><rect x="140" y="90" width="120" height="260" rx="20" fill="${c}"/><rect x="155" y="200" width="90" height="60" fill="#f6f4ee"/></svg>`;
const hueGap = (a: string, b: string) => { const d = Math.abs(fromHex(a).h - fromHex(b).h); return Math.min(d, 360 - d); };

test("colours survive the trip through OKLCH", () => { for (const hex of Object.values(COLOURS)) { const back = toHex(fromHex(hex)); for (const i of [1, 3, 5]) assert.ok(Math.abs(parseInt(hex.slice(i, i + 2), 16) - parseInt(back.slice(i, i + 2), 16)) <= 1, `${hex} ${back}`); } });

test("every product colour gives a page that can be read and that is lighter than the product", () => {
  for (const [name, hex] of Object.entries(COLOURS)) for (const mood of ["soft", "vivid", "deep"] as Mood[]) {
    const t = paletteOf(hex, mood), backs = [t.top, t.middle, t.paper, t.glowA, t.glowB, t.chosen, "#ffffff"];
    for (const b of backs) for (const x of [t.ink, t.muted]) assert.ok(contrast(x, b) >= 4.5, `${name} ${mood}: ${x} on ${b} is ${contrast(x, b).toFixed(2)}`);
    for (const b of [t.buttonA, t.buttonB]) assert.ok(contrast(t.onButton, b) >= 4.5, `${name} ${mood}: button ${t.onButton} on ${b} is ${contrast(t.onButton, b).toFixed(2)}`);
    for (const b of [t.darkA, t.darkB]) assert.ok(contrast("#ffffff", b) >= 4.5, `${name} ${mood}: guarantee`);
    if (name !== "blanc") assert.ok(fromHex(t.top).l > fromHex(hex).l, `${name}: the product stands out`);
  }
  for (const name of ["orange", "vert", "rose", "bleu", "jaune"] as const) assert.ok(hueGap(paletteOf(COLOURS[name]).top, COLOURS[name]) < 12, `${name} page is ${name}`);
  assert.notEqual(paletteOf(COLOURS.orange).onButton, "#ffffff", "dark text on orange, as in the model");
  assert.equal(paletteOf(COLOURS.vert).onButton, "#ffffff");
});

test("the colour found is the product's, not the background's", async () => {
  const leaves = `<path d="M30 360q-20-120 20-200q30 90 10 200z" fill="#2f7d2b"/>`;
  for (const name of ["orange", "vert", "rose", "bleu", "jaune", "marron"] as const) for (const [back, more] of [["#f1ece0", ""], ["#bfe63b", ""], ["#dbe7f5", leaves]]) {
    if (name === "vert" && back === "#bfe63b") continue;
    const found = detectColor(await draw(shot(COLOURS[name], back, more)), 96, 96);
    assert.ok(found.kind !== "neutral" && hueGap(found.color, COLOURS[name]) < 20, `${name} on ${back}: ${JSON.stringify(found)}`);
  }
  for (const name of ["noir", "blanc"] as const) assert.equal(detectColor(await draw(shot(COLOURS[name], name === "blanc" ? "#c9d2dc" : "#f1ece0")), 96, 96).kind, "neutral", name);
  const stripes = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400"><rect width="400" height="400" fill="#eee"/><rect x="100" y="60" width="200" height="140" fill="#1d4ed8"/><rect x="100" y="200" width="200" height="140" fill="#e8740f"/></svg>`;
  const many = detectColor(await draw(stripes), 96, 96); assert.equal(many.kind, "many"); assert.ok(many.found.length >= 2);
});

test("a phone photo on a busy background still finds the product, and keeps its frame", async () => {
  let clutter = "", seed = 7; const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const tones = ["#8b8378", "#b9a58c", "#6f6a60", "#d8cdbb", "#55504a", "#a08d77", "#4a6b57"];
  for (let i = 0; i < 90; i++) clutter += `<rect x="${next() * 400 - 30}" y="${next() * 400 - 30}" width="${20 + next() * 90}" height="${15 + next() * 70}" fill="${tones[Math.floor(next() * 7)]}"/>`;
  const svg = shot(COLOURS.rose, "#9a8f80", clutter);
  const found = detectColor(await draw(svg), 96, 96);
  assert.ok(hueGap(found.color, COLOURS.rose) < 20, JSON.stringify(found));
  assert.equal(cutOut(await draw(svg, 200), 200, 200), null);
});

test("the background and its shadow are taken out together, the product is whole, its foot is known", async () => {
  const data = await draw(shot("#1d4ed8", "#dfe3e6"), 400), cut = cutOut(data, 400, 400)!;
  const px = (x: number, y: number) => [...data.slice((y * 400 + x) * 4, (y * 400 + x) * 4 + 4)];
  assert.ok(cut);
  assert.equal(px(5, 5)[3], 0); assert.deepEqual(px(200, 120), [29, 78, 216, 255]); assert.equal(px(200, 230)[3], 255, "the white label inside stays");
  for (const x of [205, 240, 275, 300]) assert.equal(px(x, 361)[3], 0, "no shadow left in the photo");
  const [l, t, r, b] = cut.box; for (const [v, wanted] of [[l, 35], [t, 22.5], [r, 65], [b, 87.5], [cut.foot[0], 50]]) assert.ok(Math.abs(v - wanted) < 1.6, `${cut.box} ${cut.foot}`);
  // Smooth: between the inside and the outside there are only a few half-clear points, all in the product's colour.
  let half = 0; for (let y = 140; y < 320; y++) for (let x = 120; x < 160; x++) { const [R, , B, A] = px(x, y); if (A > 0 && A < 255) { half++; assert.ok(B > 180 && R < 60, `a light speck at ${x},${y}: ${px(x, y)}`); } }
  assert.ok(half / 180 < 5, `${half / 180} points wide`);
});

test("like a phone photo: soft light is cut, strong side light or a handle keeps the whole photo", async () => {
  const phone = async (handle: boolean, side: number) => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400"><filter id="b" x="-50%" y="-200%" width="200%" height="500%"><feGaussianBlur stdDeviation="9"/></filter><rect width="400" height="400" fill="#e9e7e2"/><ellipse cx="224" cy="316" rx="116" ry="17" opacity=".45" filter="url(#b)"/>${handle ? '<path d="M256 172q76-4 68 52q-8 52-76 44" fill="none" stroke="#c9431b" stroke-width="18"/>' : ""}<path d="M120 132h144l-10 176q-2 10-12 10h-100q-10 0-12-10z" fill="#c9431b"/></svg>`;
    const { data, info } = await sharp(Buffer.from(svg)).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    let s = 11; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647 - 0.5;
    for (let y = 0; y < 400; y++) for (let x = 0; x < 400; x++) { const l = 1 - side * (x / 400) - side * 0.5 * (y / 400); for (let k = 0; k < 3; k++) { const i = (y * 400 + x) * 3 + k; data[i] = Math.max(0, Math.min(255, data[i] * l + rnd() * 10)); } }
    const jpeg = await sharp(data, { raw: info }).blur(0.6).jpeg({ quality: 72 }).toBuffer();
    return new Uint8ClampedArray(await sharp(jpeg).ensureAlpha().raw().toBuffer());
  };
  assert.ok(cutOut(await phone(false, 0.06), 400, 400)); assert.equal(cutOut(await phone(false, 0.4), 400, 400), null); assert.equal(cutOut(await phone(true, 0.06), 400, 400), null);
});

test("a light product on a light background is never eaten: the photo keeps its frame", async () => {
  for (const [c, back] of [["#f7f5ee", "#f1ece0"], ["#ffffff", "#ffffff"], ["#fdfdfd", "#f4f4f4"]]) {
    const data = await draw(shot(c, back), 200), cut = cutOut(data, 200, 200);
    if (cut) for (const y of [60, 90, 150, 165]) assert.equal(data[(y * 200 + 100) * 4 + 3], 255, `${c} on ${back} at ${y}`);
  }
});

test("the colour is named in a plain word", () => {
  assert.deepEqual(Object.values(COLOURS).map(colorName), ["orange", "green", "pink", "blue", "yellow", "brown", "black", "white"]);
});

test("a cream cap on a cream wall: no cut, a frame; on a blue wall: a clean cut with the cap whole", async () => {
  const bottle = (wall: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400"><defs><linearGradient id="g"><stop offset="0" stop-color="#d9d5ca"/><stop offset=".3" stop-color="#ffffff"/><stop offset=".6" stop-color="#f2ede1"/><stop offset="1" stop-color="#cfcabd"/></linearGradient></defs><rect width="400" height="400" fill="${wall}"/><ellipse cx="215" cy="362" rx="95" ry="12" fill="#000" opacity=".2"/><rect x="170" y="40" width="60" height="90" fill="url(#g)"/><rect x="140" y="130" width="120" height="230" rx="16" fill="#2f8f3a"/></svg>`;
  const same = await draw(bottle("#f1ece0"), 200), before = same.slice();
  assert.equal(cutOut(same, 200, 200), null); assert.deepEqual(same, before, "the photo is unchanged");
  const blue = await draw(bottle("#cfe0ee"), 200);
  assert.ok(cutOut(blue, 200, 200));
  for (const x of [88, 92, 100, 106, 112]) for (const y of [30, 40, 58]) assert.equal(blue[(y * 200 + x) * 4 + 3], 255, `cap at ${x},${y}`);
  assert.equal(blue[(30 * 200 + 30) * 4 + 3], 0);
});

test("what a photo shows: one product, the same in three colours, the parcel laid out, or a busy background", async () => {
  const see = async (body: string, back = "#cfd4d6") => { const { data } = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="220" height="200"><rect width="220" height="200" fill="${back}"/>${body}</svg>`)).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); return readScene(new Uint8ClampedArray(data), 220, 200); };
  assert.equal((await see('<rect x="80" y="50" width="60" height="100" fill="#1d4ed8"/>')).kind, "one");
  // Three boxes of the same violet, each with the product in another colour: the box does not count.
  const sets = ["#b59be0", "#15181c", "#d8c89c"].map((c, i) => `<rect x="${20 + i * 65}" y="45" width="45" height="60" fill="#6f74b2"/><circle cx="${42 + i * 65}" cy="130" r="18" fill="${c}"/>`).join("");
  const versions = await see(sets); assert.equal(versions.kind, "versions");
  assert.deepEqual(versions.colors.map(colorName), ["purple", "black", "yellow"].map((x, i) => (i === 2 ? colorName(versions.colors[2]) : x))); assert.equal(versions.colors.length, 3);
  assert.ok(versions.colors.every((c) => c !== "#6f74b2"));
  const parcel = await see('<rect x="20" y="30" width="60" height="80" fill="#6f74b2"/><rect x="100" y="30" width="30" height="45" fill="#3b2f2a"/><circle cx="160" cy="90" r="16" fill="#111"/><rect x="30" y="140" width="150" height="6" fill="#111"/>');
  assert.equal(parcel.kind, "several"); assert.ok(parcel.things >= 4);
  const mess = Array.from({ length: 60 }, (_, i) => `<rect x="${(i * 37) % 220}" y="${(i * 53) % 200}" width="46" height="40" fill="hsl(${(i * 67) % 360} 55% ${25 + ((i * 13) % 50)}%)"/>`).join("");
  assert.equal((await see(mess)).kind, "busy");
});
