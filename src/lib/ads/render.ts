/** Draws an ad from the merchant's own photos and words. Nothing is generated or invented. */

export const AD_FORMATS = [
  { id: "square", label: "Square 1:1", width: 1080, height: 1080 },
  { id: "portrait", label: "Portrait 4:5", width: 1080, height: 1350 },
  { id: "story", label: "Story 9:16", width: 1080, height: 1920 },
] as const;
export type AdFormat = (typeof AD_FORMATS)[number];

export const AD_LAYOUTS = [
  { id: "offer", label: "Offer", top: "Headline", bottom: "" },
  { id: "problem", label: "Problem and solution", top: "The problem", bottom: "The solution" },
  { id: "compare", label: "Two photos", top: "First photo label", bottom: "Second photo label" },
] as const;
export type AdLayout = (typeof AD_LAYOUTS)[number]["id"];

export interface AdContent {
  layout: AdLayout;
  top: string;
  bottom: string;
  price: string;
  /** For example "Paiement à la livraison". */
  delivery: string;
  accent: string;
}

/** Breaks text into at most `maxLines` lines no wider than `maxWidth`; an ellipsis marks what does not fit. */
export function wrapText(measure: (s: string) => number, text: string, maxWidth: number, maxLines: number) {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (let i = 0; i < words.length; i++) {
    const next = line ? `${line} ${words[i]}` : words[i];
    if (measure(next) <= maxWidth || !line) { line = next; continue; }
    lines.push(line);
    line = words[i];
    if (lines.length === maxLines) { line = ""; lines[maxLines - 1] += "…"; break; }
  }
  if (line) lines.push(line);
  // A single word wider than the space, or the added ellipsis, is shortened letter by letter.
  return lines.map((l) => {
    if (measure(l) <= maxWidth) return l;
    let cut = l.replace(/…$/, "");
    while (cut && measure(`${cut}…`) > maxWidth) cut = cut.slice(0, -1);
    return `${cut}…`;
  });
}

type Photo = CanvasImageSource & { width: number; height: number };

/** The whole photo, as large as it fits, centred in the box. */
function contain(ctx: CanvasRenderingContext2D, photo: Photo, x: number, y: number, w: number, h: number) {
  const scale = Math.min(w / photo.width, h / photo.height);
  const dw = photo.width * scale, dh = photo.height * scale;
  ctx.drawImage(photo, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}

const font = (size: number, weight = 700) => `${weight} ${size}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;

export function drawAd(ctx: CanvasRenderingContext2D, format: AdFormat, photos: Photo[], ad: AdContent) {
  const { width: W, height: H } = format;
  const pad = 56;
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, W, H);

  /** A full-width band of text; returns its height. `draw` false only measures. */
  const band = (text: string, y: number, size: number, background: string, color: string, draw: boolean) => {
    if (!text.trim()) return 0;
    ctx.font = font(size);
    const lines = wrapText((s) => ctx.measureText(s).width, text, W - pad * 2, 3);
    const height = lines.length * size * 1.2 + pad;
    if (draw) {
      ctx.fillStyle = background;
      ctx.fillRect(0, y, W, height);
      ctx.fillStyle = color;
      lines.forEach((l, i) => ctx.fillText(l, W / 2, y + pad / 2 + i * size * 1.2 + size * 0.08));
    }
    return height;
  };

  const compare = ad.layout === "compare";
  const headBackground = ad.layout === "problem" ? "#1c1c1c" : ad.accent;
  const top = compare ? 0 : band(ad.top, 0, 68, headBackground, "#ffffff", true);

  // Stack the bottom bands from the lower edge up.
  const deliveryHeight = band(ad.delivery, 0, 42, "", "", false);
  const priceHeight = band(ad.price, 0, 92, "", "", false);
  const solution = ad.layout === "problem" ? ad.bottom : "";
  const solutionHeight = band(solution, 0, 54, "", "", false);
  let y = H - deliveryHeight;
  band(ad.delivery, y, 42, "#1c1c1c", "#ffffff", true);
  y -= priceHeight;
  band(ad.price, y, 92, "#ffffff", ad.accent, true);
  y -= solutionHeight;
  band(solution, y, 54, ad.accent, "#ffffff", true);

  const space = y - top - 40;
  if (!compare) {
    if (photos[0]) contain(ctx, photos[0], pad, top + 20, W - pad * 2, space);
    return;
  }
  const half = (W - pad * 3) / 2;
  [ad.top, ad.bottom].forEach((label, i) => {
    const x = pad + i * (half + pad);
    if (photos[i]) contain(ctx, photos[i], x, top + 110, half, space - 90);
    if (!label.trim()) return;
    ctx.font = font(48);
    ctx.fillStyle = i ? ad.accent : "#1c1c1c";
    ctx.fillText(wrapText((s) => ctx.measureText(s).width, label, half, 1)[0], x + half / 2, top + 40);
  });
}
