import type { Fade } from "./types";

type Band = { r: number; g: number; b: number; even: boolean };
/** A strip counts as even when its colours stay close to their average: nothing of the product reaches into it. */
function band(data: Uint8ClampedArray, width: number, x0: number, y0: number, x1: number, y1: number): Band {
  let r = 0, g = 0, b = 0, n = 0, square = 0;
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const i = (y * width + x) * 4;
    r += data[i]; g += data[i + 1]; b += data[i + 2]; n++;
  }
  r /= n; g /= n; b /= n;
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const i = (y * width + x) * 4;
    square += ((data[i] - r) ** 2 + (data[i + 1] - g) ** 2 + (data[i + 2] - b) ** 2) / 3;
  }
  return { r, g, b, even: Math.sqrt(square / n) < 14 };
}

/** The colour of a photo's edge and where that edge can melt into the page. Kept apart from the canvas, so it can be tested. */
export function readEdge(data: Uint8ClampedArray, width: number, height: number): { edge: string; fade: Fade } {
  const w = Math.max(1, Math.round(width * 0.08)), h = Math.max(1, Math.round(height * 0.08));
  const [top, bottom] = [band(data, width, 0, 0, width, h), band(data, width, 0, height - h, width, height)];
  const sides = [band(data, width, 0, 0, w, height), band(data, width, width - w, 0, width, height)];
  const hex = (k: "r" | "g" | "b") => Math.round((top[k] + bottom[k]) / 2).toString(16).padStart(2, "0");
  return { edge: `#${hex("r")}${hex("g")}${hex("b")}`, fade: !(top.even && bottom.even) ? "" : sides.every((s) => s.even) ? "all" : "band" };
}

export async function edgeOf(photo: Blob) {
  const img = await createImageBitmap(photo, { resizeWidth: 64, resizeHeight: 64 });
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  // A cut-out photo lies on white, as it does on a page.
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, 64, 64);
  ctx.drawImage(img, 0, 0);
  img.close();
  return readEdge(ctx.getImageData(0, 0, 64, 64).data, 64, 64);
}
