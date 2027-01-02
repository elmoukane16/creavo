/**
 * Takes a plain background out of a photo, in the merchant's browser. It starts from the border and only follows pixels that are the
 * background or its shadow, so nothing inside the product is touched. Shadows stay, as transparent black.
 */
export function cutOut(data: Uint8ClampedArray, width: number, height: number): boolean {
  const mean = [0, 0, 0]; let n = 0;
  const rim = (x: number, y: number) => x < 2 || y < 2 || x >= width - 2 || y >= height - 2;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (rim(x, y)) { const i = (y * width + x) * 4; if (data[i + 3] < 250) return false; for (let k = 0; k < 3; k++) mean[k] += data[i + k]; n++; }
  for (let k = 0; k < 3; k++) mean[k] = Math.max(1, mean[k] / n);
  /** How dark the background is here: 1 as at the edge, less in a shadow. Null when this is something else. */
  const shadeAt = (i: number) => {
    const parts = [0, 1, 2].map((k) => data[i + k] / mean[k]), k = (parts[0] + parts[1] + parts[2]) / 3;
    return k > 0.5 && k < 1.02 && Math.max(...parts) - Math.min(...parts) < 0.03 ? Math.min(1, k) : null;
  };
  let even = 0;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (rim(x, y) && (shadeAt((y * width + x) * 4) ?? 0) > 0.9) even++;
  // A busy background cannot be taken out honestly: the photo keeps a soft frame instead.
  if (even / n < 0.97) return false;
  const out = new Uint8Array(width * height), line: number[] = [];
  const visit = (x: number, y: number, from: number) => {
    if (x < 0 || y < 0 || x >= width || y >= height) return;
    const p = y * width + x; if (out[p]) return;
    const k = shadeAt(p * 4);
    // From one pixel to the next a shadow changes slowly; the product's outline does not.
    if (k === null || Math.abs(k - from) > 0.04) return;
    out[p] = Math.max(1, Math.round(k * 255)); line.push(p);
  };
  for (let x = 0; x < width; x++) { visit(x, 0, 1); visit(x, height - 1, 1); }
  for (let y = 0; y < height; y++) { visit(0, y, 1); visit(width - 1, y, 1); }
  for (let head = 0; head < line.length; head++) { const p = line[head], x = p % width, y = (p - x) / width, k = out[p] / 255; visit(x + 1, y, k); visit(x - 1, y, k); visit(x, y + 1, k); visit(x, y - 1, k); }
  const share = line.length / out.length;
  if (share < 0.15 || share > 0.97) return false;
  // A white product on white leaves holes between its left and right outline. Then nothing is taken out.
  let holes = 0, span = 0;
  for (let y = 0; y < height; y++) {
    let a = -1, b = -1;
    for (let x = 0; x < width; x++) if (!out[y * width + x]) { if (a < 0) a = x; b = x; }
    for (let x = a; a >= 0 && x <= b; x++) { span++; if (out[y * width + x]) holes++; }
  }
  if (!span || holes / span > 0.16) return false;
  for (let p = 0; p < out.length; p++) {
    if (!out[p]) continue;
    const i = p * 4, k = out[p] / 255;
    data[i] = data[i + 1] = data[i + 2] = 0;
    data[i + 3] = k > 0.975 ? 0 : Math.round((1 - k) * 255);
  }
  // The outline itself is half product, half background: it is softened so no light rim shows.
  const solid = (p: number) => !out[p];
  for (let y = 1; y < height - 1; y++) for (let x = 1; x < width - 1; x++) { const p = y * width + x; if (solid(p)) { const open = [p - 1, p + 1, p - width, p + width].filter((q) => !solid(q)).length; if (open) data[p * 4 + 3] = open > 1 ? 110 : 185; } }
  return true;
}
