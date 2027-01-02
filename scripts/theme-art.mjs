/**
 * Draws the pictures that come with the shop themes: node scripts/theme-art.mjs [folder for sample products]
 * Every shape is drawn here for STORAVID. No photo, no brand and no third-party file, so they are free to use and to replace.
 */
import { mkdirSync } from "node:fs";
import sharp from "sharp";

const shade = (hex, by) => `#${[1, 3, 5].map((i) => Math.max(0, Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) + by))).toString(16).padStart(2, "0")).join("")}`;
let n = 0;
/** Light falling from the left across something round. */
const round = (c, soft = 1) => { const id = `g${n++}`; return [id, `<linearGradient id="${id}"><stop offset="0" stop-color="${shade(c, -38 * soft)}"/><stop offset=".16" stop-color="${shade(c, 10)}"/><stop offset=".3" stop-color="${shade(c, 46 * soft)}"/><stop offset=".48" stop-color="${c}"/><stop offset=".86" stop-color="${shade(c, -34 * soft)}"/><stop offset="1" stop-color="${shade(c, -58 * soft)}"/></linearGradient>`]; };
const solid = (path, c, soft) => { const [id, def] = round(c, soft); return `<defs>${def}</defs><path d="${path}" fill="url(#${id})"/>`; };
const gloss = (x, y, h, w = 9, o = 0.55) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${w / 2}" fill="#fff" opacity="${o}" filter="url(#b4)"/>`;
const text = (t, x, y, size, c = "#24331b") => `<text x="${x}" y="${y}" text-anchor="middle" font-family="Georgia, serif" font-weight="700" font-size="${size}" fill="${c}">${t}</text>`;
const floor = (rx) => `<ellipse cx="${rx * 0.35}" cy="6" rx="${rx * 1.25}" ry="${rx * 0.2}" fill="#15200a" opacity=".3" filter="url(#b14)"/>`;

// Each thing stands on y = 0, centred on x = 0.
const bottle = (c, label = "sérum", cap = "#f4f2ea", small = "30 ml") => floor(78)
  + solid("M-17 -352 q0 -44 17 -44 q17 0 17 44 l6 48 h-46z", cap, 0.5) + solid("M-31 -308 h62 v52 q-31 8 -62 0z", cap, 0.55)
  + solid("M-27 -258 h54 v16 q0 10 20 20 q31 16 31 52 v150 q0 20 -22 22 q-56 7 -112 0 q-22 -2 -22 -22 v-150 q0 -36 31 -52 q20 -10 20 -20z", c)
  + solid("M-78 -142 q78 12 156 0 v92 q-78 12 -156 0z", "#f7f5ee", 0.35) + text(label, 0, -92, 29) + text(small, 0, -66, 12, "#6a7560") + gloss(-58, -206, 54, 11) + gloss(-62, -40, 24, 8, 0.4);
const tube = (c, foot, label = "visage") => floor(66)
  + solid("M-50 -52 h100 v40 q0 10 -12 12 q-38 5 -76 0 q-12 -2 -12 -12z", foot) + solid("M-74 -330 q74 9 148 0 l-20 278 q-54 8 -108 0z", c, 0.45)
  + `<path d="M-74 -330 q74 9 148 0 l-1 14 q-73 9 -146 0z" fill="#000" opacity=".07"/>` + text(label, 0, -176, 25) + `<rect x="-26" y="-160" width="52" height="2" fill="#7b8a6a" opacity=".6"/>` + gloss(-50, -290, 200, 10, 0.5);
const jar = (c, lid, label = "crème") => floor(92)
  + solid("M-88 -84 q88 12 176 0 v62 q0 18 -20 20 q-68 8 -136 0 q-20 -2 -20 -20z", c, 0.5) + solid("M-94 -128 q94 -14 188 0 v40 q-94 14 -188 0z", lid, 0.7)
  + `<ellipse cx="0" cy="-129" rx="94" ry="13" fill="${shade(lid, 22)}"/>` + text(label, 0, -34, 23) + gloss(-74, -74, 44, 8, 0.6);
const pump = (c, label = "lait") => floor(76)
  + solid("M-8 -372 h16 v60 h-16z", "#33372c") + solid("M-62 -388 q0 -12 14 -12 h72 q10 0 10 12 v10 h-96z", "#3d4235") + solid("M-30 -316 h60 v34 h-60z", "#33372c")
  + solid("M-74 -258 q0 -26 30 -26 h88 q30 0 30 26 v232 q0 24 -22 26 q-52 6 -104 0 q-22 -2 -22 -26z", c) + solid("M-74 -196 q74 11 148 0 v104 q-74 11 -148 0z", "#f7f5ee", 0.35) + text(label, 0, -134, 30) + gloss(-56, -250, 40, 10);
const leaf = (x, y, a, s, c) => `<path transform="translate(${x} ${y}) rotate(${a}) scale(${s})" d="M0 0 q17 -24 0 -62 q-19 36 0 62z" fill="${c}"/>`;
const sprig = (tall, c = "#4d8a2c") => { let out = `<path d="M0 0 q10 ${-tall / 2} -4 ${-tall}" stroke="${shade(c, -45)}" stroke-width="5" fill="none"/>`; for (let i = 1; i <= 8; i++) { const y = (-tall * (i + 0.6)) / 9, x = 7 * Math.sin((i / 9) * 3); out += leaf(x, y, 52, 1.15 - i * 0.05, shade(c, -14)) + leaf(x, y, -52, 1.15 - i * 0.05, shade(c, 16)); } return out + leaf(-4, -tall + 6, 0, 0.9, c); };
const stone = (rx, c = "#a9a79d") => floor(rx) + solid(`M${-rx} -${rx * 0.34} q${rx * 0.1} -${rx * 0.44} ${rx} -${rx * 0.44} q${rx * 0.96} 0 ${rx} ${rx * 0.44} q0 ${rx * 0.36} -${rx} ${rx * 0.36} q-${rx} 0 -${rx} -${rx * 0.36}z`, c, 0.6);
const at = (x, y, s, what, blur = "") => `<g transform="translate(${x} ${y}) scale(${s})" ${blur && `filter="url(#${blur})"`}>${what}</g>`;
const podium = (cx, cy, rx, c) => { const ry = rx * 0.17, h = rx * 0.11; return `<ellipse cx="${cx}" cy="${cy + h + 14}" rx="${rx * 1.04}" ry="${ry * 1.1}" fill="#2c3d0a" opacity=".2" filter="url(#b14)"/>` + solid(`M${cx - rx} ${cy} v${h} a${rx} ${ry} 0 0 0 ${2 * rx} 0 v${-h}z`, shade(c, -14), 0.45) + `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${shade(c, 14)}"/>`; };
const defs = `<defs><filter id="b4" x="-100%" y="-20%" width="300%" height="140%"><feGaussianBlur stdDeviation="3"/></filter><filter id="b14" x="-50%" y="-150%" width="200%" height="400%"><feGaussianBlur stdDeviation="13"/></filter><filter id="b9" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="5"/></filter></defs>`;
const svg = (w, h, back, body) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${defs}${back}${body}</svg>`;
const save = (file, art, q = 82) => sharp(Buffer.from(art)).webp({ quality: q }).toFile(file);

const LIME = "#bfe63b";
const group = (x, y, s) => at(x - 205 * s, y - 8 * s, s * 1.02, jar("#eef4dc", "#f4f2ea")) + at(x + 165 * s, y - 20 * s, s * 1.16, tube("#f6f3e9", "#8a5f21")) + at(x, y + 12 * s, s * 1.08, bottle("#2f7d2b"));
const out = new URL("../public/themes/pousse/", import.meta.url);
const path = (f) => decodeURIComponent(new URL(f, out).pathname).replace(/^\/([A-Z]:)/, "$1");
mkdirSync(path("."), { recursive: true });
const glow = (w, h) => `<rect width="${w}" height="${h}" fill="${LIME}"/><defs><radialGradient id="sun" cx=".5" cy=".45" r=".6"><stop offset="0" stop-color="#e4f59a"/><stop offset="1" stop-color="${LIME}" stop-opacity="0"/></radialGradient></defs><rect width="${w}" height="${h}" fill="url(#sun)"/>`;
await save(path("hero-phone.webp"), svg(1170, 900, glow(1170, 900), at(250, 740, 1.5, sprig(360, "#6f9f2c"), "b9") + podium(585, 715, 530, "#e2f2a6") + at(110, 760, 1.55, sprig(370)) + at(1085, 770, 1.45, sprig(340)) + group(590, 715, 1.33)));
await save(path("hero-desktop.webp"), svg(1600, 1100, glow(1600, 1100), at(420, 900, 1.9, sprig(380, "#6f9f2c"), "b9") + podium(800, 870, 640, "#e2f2a6") + at(190, 950, 2, sprig(380)) + at(1430, 950, 1.9, sprig(360)) + group(800, 880, 1.7)));

// Everyday annoyances, for the "problem" side of a landing page. The page greys them by itself.
const lib = (f) => decodeURIComponent(new URL(`../public/themes/library/${f}.webp`, import.meta.url).pathname).replace(/^\/([A-Z]:)/, "$1");
mkdirSync(lib("x").replace(/x\.webp$/, ""), { recursive: true });
const room = (body, c = "#d9d3cb") => svg(600, 500, `<rect width="600" height="500" fill="${c}"/><rect y="370" width="600" height="130" fill="${shade(c, -22)}"/>`, body);
const plate = (x, y, rx, c = "#efece6") => solid(`M${x - rx} ${y} q${rx} 26 ${rx * 2} 0 l-${rx * 0.35} 17 q-${rx * 0.65} 9 -${rx * 1.3} 0z`, c, 0.5) + `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${rx * 0.13}" fill="${shade(c, 8)}"/>`;
const cup = (x, y, s, c) => at(x, y, s, floor(44) + solid("M-46 -92 h92 l-12 86 q-34 10 -68 0z", c, 0.6) + `<ellipse cx="0" cy="-92" rx="46" ry="9" fill="${shade(c, -40)}"/>`);
await save(lib("dishes"), room(at(230, 410, 1, floor(120)) + [0, 1, 2, 3, 4, 5, 6].map((i) => plate(230 + (i % 2) * 8 - 4, 388 - i * 19, 118)).join("") + cup(222, 258, 0.9, "#c9c4bc") + cup(445, 410, 1.35, "#9a938a") + `<path d="M455 300 l60 -120" stroke="#8b8781" stroke-width="9" stroke-linecap="round"/>`));
await save(lib("cables"), room(at(300, 420, 1, floor(190)) + ["#55524e", "#8d8780", "#34322f", "#a59e95"].map((c, i) => `<path d="M${90 + i * 30} ${390 - i * 12} c${120 + i * 20} -${230 - i * 40} ${170 - i * 30} ${130 + i * 20} ${250} -${60 + i * 30} s-${170 - i * 20} -${150 - i * 20} -${40 + i * 20} -${40} s${180 - i * 10} ${190} ${190 - i * 20} ${120 + i * 6}" fill="none" stroke="${c}" stroke-width="15" stroke-linecap="round"/>`).join("") + solid("M470 360 h62 v46 h-62z", "#6e6963")));
await save(lib("shelf"), room([[90, 0.62, jar("#d8cfc0", "#a98a5c", "")], [190, 0.6, bottle("#8c9a86", "", "#d9d5cc", "")], [285, 0.66, tube("#d6cabd", "#9a8c7c", "")], [375, 0.58, pump("#8a7f74", "")], [465, 0.62, jar("#c9bfb4", "#7f766c", "")], [540, 0.56, bottle("#b59c86", "", "#cfc9bf", "")]].map(([x, s, what]) => at(x, 250, s, what) + at(x - 18, 452, s, what)).join("") + `<rect y="250" width="600" height="16" fill="#a89f94"/><rect y="452" width="600" height="16" fill="#a89f94"/>`));
await save(lib("clock"), room(at(300, 425, 1, floor(150)) + `<circle cx="300" cy="245" r="165" fill="#8f8981"/><circle cx="300" cy="238" r="158" fill="#f3f0ea"/>` + Array.from({ length: 12 }, (_, i) => `<rect x="296" y="98" width="8" height="${i % 3 ? 16 : 28}" fill="#4a4743" transform="rotate(${i * 30} 300 238)"/>`).join("") + `<path d="M300 238 L300 138 M300 238 L372 282" stroke="#33312e" stroke-width="12" stroke-linecap="round"/><circle cx="300" cy="238" r="12" fill="#33312e"/>`));
await save(lib("bag"), room(at(300, 425, 1, floor(190)) + `<path d="M215 190 q0 -110 85 -110 t85 110" fill="none" stroke="#6d655c" stroke-width="20"/>` + solid("M120 190 h360 q26 110 14 212 q-4 22 -30 22 h-328 q-26 0 -30 -22 q-12 -102 14 -212z", "#a3968a") + solid("M150 190 l30 -70 h60 l6 70z", "#c9c1b6") + solid("M350 190 l10 -90 h66 l14 90z", "#857b70")));
await save(lib("stain"), room(solid("M150 60 h300 l70 70 l-50 60 l-30 -24 v284 h-280 v-284 l-30 24 l-50 -60z", "#e9e5de", 0.35) + `<path d="M280 250 q60 -50 100 6 q46 60 -16 92 q-20 46 -66 20 q-64 4 -52 -52 q-8 -46 34 -66z" fill="#9b8468" opacity=".75"/><circle cx="395" cy="375" r="14" fill="#9b8468" opacity=".6"/>`));

/** Sample products for trying a shop out. Written only when a folder is given; they are never part of the site. */
const samples = process.argv[2];
if (samples) {
  mkdirSync(samples, { recursive: true });
  const scene = (c, body) => svg(1080, 1080, `<rect width="1080" height="1080" fill="${c}"/>`, body);
  const plants = at(190, 905, 1.7, sprig(330)) + at(900, 905, 1.6, sprig(300)) + at(250, 920, 1, stone(95)) + at(870, 925, 1, stone(80, "#98968c"));
  await save(`${samples}/serum-1.webp`, scene("#f1ece0", plants + at(540, 900, 1.85, bottle("#4ea33c"))));
  await save(`${samples}/serum-2.webp`, scene("#eef3dd", plants + at(540, 905, 2.05, bottle("#4ea33c", "sérum", "#2a2d24", "50 ml"))));
  await save(`${samples}/serum-3.webp`, scene("#e9f2cf", at(300, 860, 1.25, bottle("#2f7d2b")) + at(780, 860, 1.25, bottle("#2f7d2b")) + at(540, 900, 1.4, bottle("#4ea33c"))));
  await save(`${samples}/serum-4.webp`, svg(1080, 1080, glow(1080, 1080), podium(540, 860, 430, "#e2f2a6") + at(130, 900, 1.6, sprig(330)) + at(965, 900, 1.5, sprig(300)) + group(545, 862, 1.15)));
  await save(`${samples}/serum-5.webp`, scene("#c9dcec", at(540, 965, 2.35, bottle("#4ea33c"))));
  await save(`${samples}/gel.webp`, scene("#efeee6", plants + at(540, 900, 2, tube("#f8f6ee", "#a9cf3a"))));
  await save(`${samples}/solaire.webp`, scene("#e7edd8", at(540, 905, 2.1, tube("#f5efdc", "#8a5f21", "soleil")) + at(860, 920, 1, stone(90))));
  await save(`${samples}/creme.webp`, scene("#f3e6d0", at(540, 840, 2.2, jar("#faf7ee", "#b5803c"))));
  await save(`${samples}/lait.webp`, scene("#eee7d8", plants + at(540, 900, 1.75, pump("#2c5a2b"))));
}
