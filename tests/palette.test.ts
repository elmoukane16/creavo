/** Automatic colours: every product colour of the brief, readable everywhere, and never the background's. */
import assert from "node:assert/strict";
import { test } from "node:test";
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
  assert.equal(cutOut(await draw(svg, 200), 200, 200), false);
});

test("a plain background is taken out, the product is not touched", async () => {
  const data = await draw(shot("#1d4ed8", "#dfe3e6"), 200);
  assert.equal(cutOut(data, 200, 200), true);
  const px = (x: number, y: number) => [...data.slice((y * 200 + x) * 4, (y * 200 + x) * 4 + 4)];
  assert.equal(px(5, 5)[3], 0); assert.deepEqual(px(100, 60), [29, 78, 216, 255]);
  assert.equal(px(100, 115)[3], 255, "the white label inside stays");
  const shadow = px(140, 177); assert.ok(shadow[3] > 5 && shadow[3] < 120, `a soft shadow: ${shadow}`);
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
  assert.equal(cutOut(same, 200, 200), false); assert.deepEqual(same, before, "the photo is unchanged");
  const blue = await draw(bottle("#cfe0ee"), 200);
  assert.equal(cutOut(blue, 200, 200), true);
  for (const x of [88, 92, 100, 106, 112]) for (const y of [28, 40, 58]) assert.equal(blue[(y * 200 + x) * 4 + 3], 255, `cap at ${x},${y}`);
  assert.equal(blue[(30 * 200 + 30) * 4 + 3], 0);
});
