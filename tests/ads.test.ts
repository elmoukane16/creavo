import assert from "node:assert/strict";
import { test } from "node:test";
import { wrapText } from "../src/lib/ads/render.ts";

const measure = (s: string) => s.length * 10;

test("ad text wraps and never exceeds its space", () => {
  assert.deepEqual(wrapText(measure, "", 100, 3), []);
  assert.deepEqual(wrapText(measure, "one two three", 80, 3), ["one two", "three"]);
  const long = wrapText(measure, "aaaa bbbb cccc dddd eeee ffff", 90, 2);
  assert.equal(long.length, 2);
  assert.ok(long[1].endsWith("…"));
  assert.ok(long.every((l) => measure(l) <= 90));
  const word = wrapText(measure, "supercalifragilistic", 80, 3);
  assert.ok(measure(word[0]) <= 80 && word[0].endsWith("…"));
});
