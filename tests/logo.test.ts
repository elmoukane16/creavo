/** The mark is drawn twice: with design tokens on screen, and as images for the favicon and home screen. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { workerSource } from "../src/lib/worker.ts";

test("the logo has the same colours on screen and in its icons", () => {
  const css = readFileSync("src/app/globals.css", "utf8"), icon = readFileSync("src/lib/mark.ts", "utf8");
  for (const [token, name] of [["--logo-tile", "tile"], ["--logo-ink", "ink"]]) {
    const onScreen = new RegExp(`${token}: ([^;]+);`).exec(css)?.[1];
    assert.ok(onScreen);
    assert.equal(new RegExp(`${name}: "([^"]+)"`).exec(icon)?.[1], onScreen);
  }
});

test("the start screen and the app's surroundings use the same colours", () => {
  const icon = readFileSync("src/lib/mark.ts", "utf8"), night = /night: "([^"]+)"/.exec(icon)![1];
  const worker = workerSource(false), tile = /tile: "([^"]+)"/.exec(icon)![1];
  assert.ok(worker.includes(`background:${tile}`));
  assert.ok(worker.includes(`theme-color\\" content=\\"${night}`));
  const manifest = readFileSync("src/app/manifest.ts", "utf8");
  for (const key of ["background_color", "theme_color"]) assert.ok(manifest.includes(`${key}: "${night}"`), key);
  assert.ok(readFileSync("src/app/layout.tsx", "utf8").includes(`themeColor: "${night}"`));
});
