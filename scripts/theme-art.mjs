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


// Make-up, for Pêche.
const GOLD = "#b98a3e", PLUM = "#4a1a14";
const tubeOf = (r, top, h, c, soft) => solid(`M${-r} ${top} h${2 * r} v${h} q${-r} ${r * 0.22} ${-2 * r} 0z`, c, soft);
const lipstick = (c) => floor(52) + solid("M-31 -270 q0 -78 30 -94 q32 6 32 94 v40 h-62z", c, 0.9) + gloss(-19, -330, 90, 8, 0.4) + tubeOf(36, -236, 76, GOLD) + tubeOf(44, -166, 166, PLUM, 0.8) + gloss(-30, -150, 120, 7, 0.28);
const cap = () => floor(50) + tubeOf(44, -196, 196, PLUM, 0.8) + `<ellipse cy="-196" rx="44" ry="8" fill="${shade(PLUM, 26)}"/>` + gloss(-30, -180, 150, 7, 0.28);
const perfume = (c, label = "rose") => floor(100) + solid("M-36 -318 h72 v70 h-72z", GOLD) + solid("M-20 -250 h40 v26 h-40z", shade(GOLD, -30)) + solid("M-104 -196 q0 -32 32 -32 h144 q32 0 32 32 v164 q0 32 -32 32 h-144 q-32 0 -32 -32z", c, 0.55) + `<rect x="-56" y="-150" width="112" height="78" fill="#fdf6f0"/>` + text(label, 0, -104, 24, "#6b2a20") + gloss(-84, -190, 120, 10, 0.45);
const oil = (c, label = "huile") => bottle(c, label, "#33221c") + tubeOf(33, -310, 50, GOLD);
// Everyday objects, for Bazar.
const NAVY = "#173a68";
const suitcase = (c) => floor(140) + `<path d="M-52 -372 v-104 h104 v104" fill="none" stroke="#9aa3ad" stroke-width="11"/><rect x="-62" y="-488" width="124" height="18" rx="9" fill="#22262c"/>` + [-92, 92].map((x) => `<rect x="${x - 13}" y="-22" width="26" height="24" rx="9" fill="#22262c"/>`).join("") + solid("M-132 -344 q0 -34 34 -34 h196 q34 0 34 34 v296 q0 34 -34 34 h-196 q-34 0 -34 -34z", c, 0.7) + [-88, -44, 0, 44, 88].map((x) => `<rect x="${x - 3}" y="-350" width="6" height="308" rx="3" fill="#000" opacity=".13"/>`).join("") + gloss(-112, -330, 240, 9, 0.35);
const blender = (c, juice = "#f2857a") => floor(84) + `<path d="M-34 -372 a34 40 0 0 1 68 0" fill="none" stroke="${shade(c, -12)}" stroke-width="17"/>` + solid("M-76 -262 h152 v-16 h-152z", c) + `<path d="M-68 -330 h136 v206 h-136z" fill="#eef6fa" opacity=".82"/>` + solid("M-62 -268 h124 v140 h-124z", juice, 0.5) + `<path d="M-68 -330 h136 v206 h-136z" fill="none" stroke="#b9cfdb" stroke-width="3"/>` + tubeOf(78, -374, 48, c) + solid("M-74 -132 h148 l8 20 v88 q0 22 -22 24 q-60 7 -120 0 q-22 -2 -22 -24 v-88z", c) + `<circle cy="-62" r="17" fill="#fff"/>` + gloss(-52, -312, 170, 9, 0.7) + gloss(-62, -106, 70, 8, 0.4);
const headphones = (c, trim = GOLD) => floor(150) + `<path d="M-138 -170 C-150 -430 150 -430 138 -170" fill="none" stroke="${trim}" stroke-width="15"/><path d="M-112 -290 C-62 -392 62 -392 112 -290" fill="none" stroke="${c}" stroke-width="36" stroke-linecap="round"/>` + [-1, 1].map((d) => at(d * 138, -104, 1, `<g transform="rotate(${d * 7})">${solid("M-40 -76 q40 -34 80 0 q16 76 0 152 q-40 34 -80 0 q-16 -76 0 -152z", c)}<rect x="${d < 0 ? -50 : 22}" y="-66" width="28" height="132" rx="14" fill="${shade(c, -22)}"/><rect x="${d < 0 ? 24 : -46}" y="-82" width="24" height="164" rx="12" fill="${shade(c, 16)}"/></g>`)).join("");
const speaker = (c) => floor(140) + solid("M-140 -150 q0 -42 42 -42 h196 q42 0 42 42 v108 q0 42 -42 42 h-196 q-42 0 -42 -42z", c, 0.6) + `<circle cx="-28" cy="-96" r="72" fill="#c8ced4"/><circle cx="-28" cy="-96" r="63" fill="#1f2328"/><circle cx="-28" cy="-96" r="26" fill="#3a4149"/><circle cx="92" cy="-142" r="13" fill="#fff"/><path d="M66 -192 q12 -44 60 -30" fill="none" stroke="#2a2f35" stroke-width="10" stroke-linecap="round"/>` + gloss(-122, -150, 90, 9, 0.35);
const lamp = (top, foot) => floor(92) + solid("M-15 -190 h30 l8 150 q44 8 52 40 q-75 12 -150 0 q8 -32 52 -40z", foot) + solid("M-136 -196 q0 -128 136 -134 q136 6 136 134 q-136 26 -272 0z", top, 0.4) + gloss(-96, -284, 80, 11, 0.5);
const plant = () => floor(70) + [[-52, -150, -38], [52, -150, 38], [-26, -230, -16], [30, -226, 18], [0, -262, 0]].map(([x, h, a], i) => `<path transform="translate(${x * 0.5} -96) rotate(${a})" d="M-15 0 q-16 ${h * 0.5} 15 ${h} q31 ${-h * 0.5} 15 ${-h}z" fill="${shade("#2f7a4b", i * 9 - 18)}"/>`).join("") + solid("M-66 -104 h132 l-14 92 q-52 14 -104 0z", "#f1ece2", 0.5);

const wash = (w, h, c, light) => `<defs><radialGradient id="sun" cx=".5" cy=".42" r=".65"><stop offset="0" stop-color="${light}"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient></defs><rect width="${w}" height="${h}" fill="${c}"/><rect width="${w}" height="${h}" fill="url(#sun)"/>`;
const rays = (w, h, c) => [0.05, 0.3, 0.52, 0.8].map((x, i) => `<path d="M${w * x} 0 h${w * (i % 2 ? 0.06 : 0.11)} l${-w * 0.34} ${h} h${-w * (i % 2 ? 0.06 : 0.11)}z" fill="${c}" opacity=".3" filter="url(#b9)"/>`).join("");
const inTheme = (theme, f) => { const d = path(`../${theme}/`); mkdirSync(d, { recursive: true }); return `${d}${f}`; };
const PEACH = "#f9cdb7", SKY = "#cfe4f5";
const makeUp = (x, y, s) => at(x + 40 * s, y - 42 * s, s * 1.18, tube("#f3b3a0", "#8f4a3a", "crème")) + at(x - 210 * s, y - 14 * s, s * 1.06, oil("#ee9f98", "sérum")) + at(x + 235 * s, y - 12 * s, s * 1.05, perfume("#f2b184")) + at(x + 40 * s, y + 26 * s, s * 0.95, jar("#fdf3ec", "#8f4a3a", "jour")) + at(x + 415 * s, y + 18 * s, s * 0.95, lipstick("#cf3f6d"));
const mix = (x, y, s) => at(x - 215 * s, y - 20 * s, s * 1.15, suitcase("#f2b632")) + at(x + 165 * s, y - 10 * s, s * 1.08, blender(NAVY)) + at(x + 415 * s, y - 22 * s, s * 1.15, plant()) + at(x - 15 * s, y + 42 * s, s * 0.82, speaker("#4b6f9e"));
await save(inTheme("peche", "hero-phone.webp"), svg(1170, 900, wash(1170, 900, PEACH, "#fde6da") + rays(1170, 900, "#f3b096"), podium(585, 735, 540, "#fbe3d8") + makeUp(530, 740, 1.16)));
await save(inTheme("peche", "hero-desktop.webp"), svg(1600, 1100, wash(1600, 1100, PEACH, "#fde6da") + rays(1600, 1100, "#f3b096"), podium(800, 890, 660, "#fbe3d8") + makeUp(730, 895, 1.5)));
await save(inTheme("bazar", "hero-phone.webp"), svg(1170, 900, wash(1170, 900, SKY, "#eaf4fb"), podium(585, 745, 540, "#e8eff4") + mix(530, 750, 1.16)));
await save(inTheme("bazar", "hero-desktop.webp"), svg(1600, 1100, wash(1600, 1100, SKY, "#eaf4fb"), podium(800, 900, 660, "#e8eff4") + mix(735, 905, 1.45)));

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

  const stage = (c, light, body, ray) => svg(1080, 1080, wash(1080, 1080, c, light) + (ray ? rays(1080, 1080, ray) : ""), body);
  for (const [f, c, back, ray] of [["rouge", "#b3123b", "#f6d5ca", "#efb9a8"], ["rose", "#d6587f", "#f4d3dc", "#eab6c6"], ["terre", "#8f3a24", "#f3dcc6", "#e6c3a2"]]) {
    await save(`${samples}/levres-${f}.webp`, stage(back, shade(back, 10), podium(540, 850, 410, shade(back, 14)) + at(400, 865, 1.35, cap()) + at(640, 875, 1.85, lipstick(c)), ray));
    await save(`${samples}/levres-${f}-seul.webp`, scene(shade(back, -6), at(540, 950, 2.3, lipstick(c))));
  }
  await save(`${samples}/levres-trois.webp`, stage("#f6cdbb", "#fbe2d6", podium(540, 880, 440, "#fbe3d8") + at(270, 880, 1.7, lipstick("#b3123b")) + at(540, 915, 1.8, lipstick("#d6587f")) + at(810, 880, 1.7, lipstick("#8f3a24")), "#f0b39b"));
  await save(`${samples}/parfum.webp`, stage("#f6dbc6", "#fcece0", at(540, 870, 1.95, perfume("#f2b184")), "#ecc2a2"));
  await save(`${samples}/huile.webp`, stage("#f5e3cc", "#fbf0e0", at(540, 880, 1.75, oil("#e8a93a")), "#ead0a8"));
  await save(`${samples}/nuit.webp`, stage("#e7dbf1", "#f3ecf8", at(540, 800, 2.1, jar("#c9a9e6", "#8a5233", "nuit")), "#d2bfe4"));
  for (const [f, c, back] of [["bleu", NAVY, "#dfe9f0"], ["jaune", "#f2b632", "#f6e8c8"], ["corail", "#f0705c", "#f8dcd4"]]) {
    await save(`${samples}/casque-${f}.webp`, stage(back, shade(back, 9), podium(540, 850, 430, shade(back, 12)) + at(540, 860, 1.75, headphones(c, f === "bleu" ? GOLD : "#aab2ba"))));
    await save(`${samples}/mixeur-${f}.webp`, stage(back, shade(back, 9), podium(540, 900, 380, shade(back, 12)) + at(540, 905, 1.9, blender(c))));
    await save(`${samples}/mixeur-${f}-seul.webp`, scene(shade(back, -12), at(540, 950, 2.1, blender(c))));
  }
  await save(`${samples}/mixeur-trois.webp`, stage("#cfe4f0", "#e6f1f7", [["#f2b632", 220], [NAVY, 540], ["#f0705c", 860]].map(([c, x]) => at(x, 820, 1.35, blender(c))).join("")));
  await save(`${samples}/valise.webp`, stage("#dcebd7", "#edf5ea", at(540, 930, 1.55, suitcase("#2f8a55"))));
  await save(`${samples}/enceinte-orange.webp`, scene("#dbe6ea", at(540, 800, 2.4, speaker("#ee7b30"))));
  await save(`${samples}/enceinte-orange-2.webp`, stage("#f8dcc4", "#fdeee0", podium(540, 820, 430, "#fdeadb") + at(540, 830, 1.9, speaker("#ee7b30")) + at(910, 830, 1.1, plant())));
  await save(`${samples}/lampe-blanche.webp`, scene("#b9a793", at(540, 890, 2.1, lamp("#fbfaf7", "#f1efea"))));
  await save(`${samples}/lampe-blanche-2.webp`, stage("#dcd3c7", "#efe9e0", podium(540, 860, 420, "#efe8dd") + at(500, 870, 1.8, lamp("#fbfaf7", "#f1efea")) + at(890, 870, 1.15, plant())));
  await save(`${samples}/lampe-terre.webp`, stage("#f7e1c9", "#fdf0df", at(540, 880, 1.9, lamp("#fbe3b4", "#c05a35"))));
}
