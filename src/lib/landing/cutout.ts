/**
 * Takes a plain background out of a photo, in the merchant's browser. It starts from the border and only follows what is the background
 * or its shadow, through openings wide enough to be a wall and not a pale strip of the product. Shadows stay, as transparent black.
 * When the result would be doubtful it returns false and changes nothing: the photo keeps a soft frame instead.
 */
export function cutOut(data: Uint8ClampedArray, width: number, height: number): boolean {
  const mean = [0, 0, 0]; let n = 0;
  const rim = (x: number, y: number) => x < 2 || y < 2 || x >= width - 2 || y >= height - 2;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (rim(x, y)) { const i = (y * width + x) * 4; if (data[i + 3] < 250) return false; for (let k = 0; k < 3; k++) mean[k] += data[i + k]; n++; }
  for (let k = 0; k < 3; k++) mean[k] = Math.max(1, mean[k] / n);

  // How dark the background is at each point: 1 as at the edge, less in a shadow, 0 where this is something else.
  const size = width * height, shade = new Float32Array(size);
  for (let p = 0; p < size; p++) {
    const r = data[p * 4] / mean[0], g = data[p * 4 + 1] / mean[1], b = data[p * 4 + 2] / mean[2], k = (r + g + b) / 3;
    if (k > 0.5 && k < 1.02 && Math.max(r, g, b) - Math.min(r, g, b) < 0.03) shade[p] = Math.min(1, k);
  }
  let even = 0;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (rim(x, y) && shade[y * width + x] > 0.9) even++;
  if (even / n < 0.97) return false; // a busy background

  // Points with background all around them: an opening must be a few pixels wide to be followed.
  const reach = Math.max(1, Math.round(Math.min(width, height) * 0.005)), sums = new Int32Array((width + 1) * (height + 1));
  for (let y = 0; y < height; y++) for (let x = 0, row = 0; x < width; x++) { row += shade[y * width + x] ? 1 : 0; sums[(y + 1) * (width + 1) + x + 1] = sums[y * (width + 1) + x + 1] + row; }
  const open = (x: number, y: number) => {
    const a = Math.max(0, x - reach), b = Math.min(width, x + reach + 1), c = Math.max(0, y - reach), d = Math.min(height, y + reach + 1), W = width + 1;
    return sums[d * W + b] - sums[c * W + b] - sums[d * W + a] + sums[c * W + a] === (b - a) * (d - c);
  };
  /** 1: wide background, 2: background beside it, up to the product's outline. */
  const out = new Uint8Array(size);
  let line: number[] = [];
  // From one pixel to the next a shadow changes slowly; the product's outline does not.
  const visit = (x: number, y: number, from: number) => { if (x < 0 || y < 0 || x >= width || y >= height) return; const p = y * width + x; if (out[p] || !shade[p] || Math.abs(shade[p] - from) > 0.04 || !open(x, y)) return; out[p] = 1; line.push(p); };
  for (let x = 0; x < width; x++) { visit(x, 0, 1); visit(x, height - 1, 1); }
  for (let y = 0; y < height; y++) { visit(0, y, 1); visit(width - 1, y, 1); }
  for (let head = 0; head < line.length; head++) { const p = line[head], x = p % width, y = (p - x) / width, k = shade[p]; visit(x + 1, y, k); visit(x - 1, y, k); visit(x, y + 1, k); visit(x, y - 1, k); }
  // Then up to the outline, no further than the distance kept above.
  for (let step = 0; step < reach * 2; step++) {
    const next: number[] = [];
    for (const p of line) { const x = p % width; for (const q of [x + 1 < width ? p + 1 : -1, x > 0 ? p - 1 : -1, p + width < size ? p + width : -1, p - width]) if (q >= 0 && !out[q] && shade[q] && Math.abs(shade[q] - shade[p]) < 0.07) { out[q] = 2; next.push(q); } }
    line = next;
  }

  // Is the outline a real difference? A cream cap on a cream wall cannot be told from its shadow, and would be nibbled.
  const like = (p: number) => { const a = data[p * 4] / mean[0], g = data[p * 4 + 1] / mean[1], b = data[p * 4 + 2] / mean[2], k = (a + g + b) / 3; return k > 0.55 && k < 1.12 && Math.max(a, g, b) - Math.min(a, g, b) < 0.075; };
  line = [];
  let outline = 0, unsure = 0;
  const deep = Math.max(3, reach);
  for (let y = deep; y < height - deep; y++) for (let x = deep; x < width - deep; x++) { const p = y * width + x; if (out[p]) continue; for (const d of [1, -1, width, -width]) if (out[p + d] && shade[p + d] > 0.955) { outline++; if (!out[p - d * deep] && like(p - d * deep)) unsure++; break; } }
  if (!outline || unsure / outline > 0.1) return false;
  // The product is clearly something else, so what remains of the shadow under it can go too, however uneven.
  for (let p = 0; p < size; p++) if (out[p]) line.push(p);
  for (let head = 0; head < line.length; head++) { const p = line[head], x = p % width; for (const q of [x + 1 < width ? p + 1 : -1, x > 0 ? p - 1 : -1, p + width < size ? p + width : -1, p - width]) if (q >= 0 && !out[q] && shade[q]) { out[q] = 2; line.push(q); } }

  let gone = 0, left = 0, holes = 0, span = 0;
  for (let y = 0; y < height; y++) {
    let a = -1, b = -1;
    for (let x = 0; x < width; x++) { const p = y * width + x; if (out[p]) gone++; else { if (a < 0) a = x; b = x; if (shade[p] > 0.985) left++; } }
    for (let x = a; a >= 0 && x <= b; x++) { span++; if (out[y * width + x]) holes++; }
  }
  // Nearly nothing or everything taken, a product with holes, or much of the background's own tone still inside: not a clean cut.
  if (gone / size < 0.15 || gone / size > 0.97 || holes / span > 0.16 || left / size > 0.015) return false;

  for (let p = 0; p < size; p++) if (out[p]) { data[p * 4] = data[p * 4 + 1] = data[p * 4 + 2] = 0; data[p * 4 + 3] = shade[p] > 0.975 ? 0 : Math.round((1 - shade[p]) * 255); }
  // The outline is half product, half background. It takes the colour found two steps inside, and is softened.
  for (let y = 2; y < height - 2; y++) for (let x = 2; x < width - 2; x++) {
    const p = y * width + x;
    if (out[p]) continue;
    const sides = [1, -1, width, -width].filter((d) => out[p + d]);
    if (!sides.length) continue;
    const inside = p - 2 * sides[0];
    if (!out[inside]) for (let k = 0; k < 3; k++) data[p * 4 + k] = data[inside * 4 + k];
    data[p * 4 + 3] = sides.length > 1 ? 110 : 185;
  }
  return true;
}
