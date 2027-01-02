/**
 * Takes a plain background out of a photo, in the merchant's browser, with the shadow that lies on it. The page then draws its own soft
 * shadow. It only follows the background from the border inwards. When the result would not be clean it returns null and changes
 * nothing: the whole photo is then shown in a rounded frame.
 */
export interface CutShape {
  /** Width divided by height of the photo. */ ratio: number;
  /** Where the product is, in percent of the photo: left, top, right, bottom. */ box: [number, number, number, number];
  /** Where it stands: centre and width of its foot, in percent of the photo's width. */ foot: [number, number];
}
const percent = (n: number) => Math.round(n * 1000) / 10;

export function cutOut(data: Uint8ClampedArray, width: number, height: number): CutShape | null {
  const size = width * height, mean = [0, 0, 0]; let n = 0;
  const rim = (x: number, y: number) => x < 3 || y < 3 || x >= width - 3 || y >= height - 3;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (rim(x, y)) { const i = (y * width + x) * 4; if (data[i + 3] < 250) return null; for (let k = 0; k < 3; k++) mean[k] += data[i + k]; n++; }
  for (let k = 0; k < 3; k++) mean[k] = Math.max(1, mean[k] / n);

  // How bright the background is at each point: about 1 in the open, less in a shadow, 0 where this is something else.
  const shade = new Float32Array(size);
  const ratios = (p: number): [number, number] => { const a = data[p * 4] / mean[0], b = data[p * 4 + 1] / mean[1], c = data[p * 4 + 2] / mean[2], k = (a + b + c) / 3; return [k, (Math.max(a, b, c) - Math.min(a, b, c)) / Math.max(0.25, k)]; };
  for (let p = 0; p < size; p++) { const [k, spread] = ratios(p); if (k > 0.3 && k < 1.11 && spread < 0.045) shade[p] = k; }
  let even = 0;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (rim(x, y) && shade[y * width + x] > 0.88) even++;
  if (even / n < 0.97) return null; // a busy or unevenly lit background

  // From one pixel to the next the light changes slowly; the product's outline does not.
  const out = new Uint8Array(size), line: number[] = [];
  const visit = (x: number, y: number, from: number) => { if (x < 0 || y < 0 || x >= width || y >= height) return; const p = y * width + x; if (out[p] || !shade[p] || Math.abs(shade[p] - from) > 0.07) return; out[p] = 1; line.push(p); };
  for (let x = 0; x < width; x++) { visit(x, 0, shade[x]); visit(x, height - 1, shade[size - width + x]); }
  for (let y = 0; y < height; y++) { visit(0, y, shade[y * width]); visit(width - 1, y, shade[y * width + width - 1]); }
  for (let head = 0; head < line.length; head++) { const p = line[head], x = p % width, y = (p - x) / width, k = shade[p]; visit(x + 1, y, k); visit(x - 1, y, k); visit(x, y + 1, k); visit(x, y - 1, k); }

  // Grain on the wall, as phones leave in soft light, is wall too: tiny islands, never a part of the product.
  const grain = new Uint8Array(size);
  for (let s = 0; s < size; s++) {
    if (out[s] || grain[s]) continue;
    const queue = [s]; grain[s] = 1;
    for (let head = 0; head < queue.length; head++) { const p = queue[head], x = p % width; for (const q of [x + 1 < width ? p + 1 : -1, x > 0 ? p - 1 : -1, p + width < size ? p + width : -1, p - width]) if (q >= 0 && !out[q] && !grain[q]) { grain[q] = 1; queue.push(q); } }
    if (queue.length < size * 0.0004) for (const p of queue) { out[p] = 1; if (!shade[p]) shade[p] = 1; }
  }

  // Is the outline a real difference? A cream cap on a cream wall cannot be told from its shadow, and would be nibbled.
  const like = (p: number) => { const [k, spread] = ratios(p); return k > 0.55 && k < 1.12 && spread < 0.08; };
  const deep = Math.max(6, Math.round(Math.min(width, height) * 0.006));
  let outline = 0, unsure = 0;
  for (let y = deep; y < height - deep; y++) for (let x = deep; x < width - deep; x++) { const p = y * width + x; if (out[p]) continue; for (const d of [1, -1, width, -width]) if (out[p + d] && shade[p + d] > 0.95) { outline++; if (!out[p - d * deep] && like(p - d * deep)) unsure++; break; } }
  if (!outline || unsure / outline > 0.1) return null;
  // The product is clearly something else, so all of its shadow can go, however uneven.
  for (let p = 0; p < size; p++) if (out[p]) line.push(p);
  for (let head = 0; head < line.length; head++) { const p = line[head], x = p % width; for (const q of [x + 1 < width ? p + 1 : -1, x > 0 ? p - 1 : -1, p + width < size ? p + width : -1, p - width]) if (q >= 0 && !out[q] && (shade[q] || (like(q) && ratios(q)[0] < 0.93))) { out[q] = 1; line.push(q); } }

  // Right under the product the shadow is darkest and its tint less sure: a few pixels more, only from a shadow.
  const loose = (p: number) => { const [k, spread] = ratios(p); return k > 0.3 && k < 0.97 && spread < 0.14; };
  let edge: number[] = [];
  for (let p = 0; p < size; p++) if (out[p] && shade[p] < 0.93) edge.push(p);
  for (let step = 0; step < Math.round(Math.min(width, height) * 0.012); step++) { const next: number[] = []; for (const p of edge) { const x = p % width; for (const q of [x + 1 < width ? p + 1 : -1, x > 0 ? p - 1 : -1, p + width < size ? p + width : -1, p - width]) if (q >= 0 && !out[q] && loose(q)) { out[q] = 1; next.push(q); } } edge = next; }
  // The wall seen through a handle: it cannot be told from a pale part of the product, so the photo stays whole.
  const seen = new Uint8Array(size);
  for (let s = 0; s < size; s++) {
    if (out[s] || seen[s] || !(shade[s] > 0.8)) continue;
    const queue = [s]; seen[s] = 1;
    for (let head = 0; head < queue.length; head++) { const p = queue[head], x = p % width; for (const q of [x + 1 < width ? p + 1 : -1, x > 0 ? p - 1 : -1, p + width < size ? p + width : -1, p - width]) if (q >= 0 && !out[q] && !seen[q] && shade[q] > 0.8) { seen[q] = 1; queue.push(q); } }
    if (queue.length > size * 0.002) {
      // A grey part of the product is darker than the wall beside it. Anything as light as the wall, or lighter, is in doubt.
      let own = 0, wall = 0, near = 0, low = height, high = 0;
      for (const p of queue) { own += shade[p]; const y = Math.floor(p / width); if (y < low) low = y; if (y > high) high = y; }
      for (let y = low; y <= high; y++) for (let x = 0; x < width; x += 3) { const p = y * width + x; if (out[p] && shade[p] > 0.8) { wall += shade[p]; near++; } }
      if (!near || own / queue.length > wall / near - 0.07) return null;
    }
  }

  // Rounds the outline off: a point stays when most of what is around it stays. Specks go, notches fill.
  const around = (keep: Float32Array, r: number) => {
    const W = width + 1, sums = new Float64Array(W * (height + 1)), mid = new Float32Array(size);
    for (let y = 0; y < height; y++) for (let x = 0, row = 0; x < width; x++) { row += keep[y * width + x]; sums[(y + 1) * W + x + 1] = sums[y * W + x + 1] + row; }
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) { const a = Math.max(0, x - r), b = Math.min(width, x + r + 1), c = Math.max(0, y - r), d = Math.min(height, y + r + 1); mid[y * width + x] = (sums[d * W + b] - sums[c * W + b] - sums[d * W + a] + sums[c * W + a]) / ((b - a) * (d - c)); }
    return mid;
  };
  let keep = Float32Array.from(out, (o) => (o ? 0 : 1));
  const r = Math.max(1, Math.round(Math.min(width, height) * 0.005));
  const before = keep;
  for (let pass = 0; pass < 2; pass++) keep = around(keep, r).map((v) => (v > 0.5 ? 1 : 0)) as Float32Array<ArrayBuffer>;

  // Only whole things stay: crumbs far smaller than the product are leftovers of the background.
  const label = new Int32Array(size), parts: number[] = [0];
  for (let s = 0; s < size; s++) {
    if (!keep[s] || label[s]) continue;
    const id = parts.length, queue = [s]; label[s] = id;
    for (let head = 0; head < queue.length; head++) { const p = queue[head], x = p % width; for (const q of [x + 1 < width ? p + 1 : -1, x > 0 ? p - 1 : -1, p + width < size ? p + width : -1, p - width]) if (q >= 0 && keep[q] && !label[q]) { label[q] = id; queue.push(q); } }
    parts.push(queue.length);
  }
  const largest = Math.max(...parts);
  if (largest < size * 0.02) return null;
  let crumbs = 0;
  for (let p = 0; p < size; p++) if (label[p] && parts[label[p]] < largest * 0.02) { keep[p] = 0; crumbs++; }

  let gone = 0, changed = 0, holes = 0, span = 0, left = width, right = 0, top = height, bottom = 0;
  for (let y = 0; y < height; y++) {
    let a = -1, b = -1;
    for (let x = 0; x < width; x++) { const p = y * width + x; if (keep[p] !== before[p]) changed++; if (!keep[p]) gone++; else { if (a < 0) a = x; b = x; } }
    if (a >= 0) { left = Math.min(left, a); right = Math.max(right, b); top = Math.min(top, y); bottom = y; for (let x = a; x <= b; x++) { span++; if (!keep[y * width + x]) holes++; } }
  }
  // Not a clean cut: nearly everything or nothing taken, a product full of holes, a ragged outline, many crumbs, or one that leaves the photo.
  if (gone / size < 0.15 || gone / size > 0.97 || holes / span > 0.3 || changed / outline > 0.9 || crumbs / largest > 0.03 || left < 3 || top < 3 || right > width - 4 || bottom > height - 4) return null;

  // A smooth outline with a soft edge of about two pixels. Every point that touched the old background takes the colour of the nearest one well
  // inside the product, so nothing of that background is left.
  const wide = Math.max(1, Math.round(r * 0.6)), soft = around(around(keep, wide), wide), sure = around(before, Math.max(2, r)), source = data.slice();
  const ways = Array.from({ length: 16 }, (_, i) => [Math.cos((i * Math.PI) / 8), Math.sin((i * Math.PI) / 8)]);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const p = y * width + x, i = p * 4, alpha = Math.max(0, Math.min(1, (soft[p] - 0.6) * 4));
    if (alpha && sure[p] < 0.999) {
      let found = -1;
      for (let d = 1; d <= 14 && found < 0; d++) for (const [dx, dy] of ways) { const u = Math.round(x + dx * d), v = Math.round(y + dy * d); if (u >= 0 && v >= 0 && u < width && v < height && sure[v * width + u] >= 0.999) { found = v * width + u; break; } }
      if (found >= 0) for (let k = 0; k < 3; k++) data[i + k] = source[found * 4 + k];
    }
    data[i + 3] = Math.round(alpha * 255);
    if (!alpha) data[i] = data[i + 1] = data[i + 2] = 0;
  }
  // The foot: what touches the floor, near the lowest point.
  let from = width, to = 0;
  for (let y = Math.max(top, Math.round(bottom - (bottom - top) * 0.06)); y <= bottom; y++) for (let x = left; x <= right; x++) if (keep[y * width + x]) { from = Math.min(from, x); to = Math.max(to, x); }
  return { ratio: Math.round((width / height) * 1000) / 1000, box: [percent(left / width), percent(top / height), percent((right + 1) / width), percent((bottom + 1) / height)], foot: [percent((from + to + 1) / 2 / width), percent((to - from + 1) / width)] };
}
