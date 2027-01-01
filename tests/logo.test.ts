/** The mark is drawn twice: with design tokens on screen, and as images for the favicon and home screen. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

test("the logo has the same colours on screen and in its icons", () => {
  const css = readFileSync("src/app/globals.css", "utf8"), icon = readFileSync("src/lib/app-icon.tsx", "utf8");
  for (const [token, name] of [["--logo-tile", "tile"], ["--logo-ink", "ink"]]) {
    const onScreen = new RegExp(`${token}: ([^;]+);`).exec(css)?.[1];
    assert.ok(onScreen);
    assert.equal(new RegExp(`${name}: "([^"]+)"`).exec(icon)?.[1], onScreen);
  }
});
