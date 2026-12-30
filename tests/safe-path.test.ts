import assert from "node:assert/strict";
import { test } from "node:test";
import { safePath } from "../src/lib/safe-path.ts";

test("only paths on this site are followed after signing in", () => {
  assert.equal(safePath("/orders?order=SF-1"), "/orders?order=SF-1");
  for (const bad of [null, "", "orders", "https://attacker.example", "//attacker.example", "/\\attacker.example", "/\t/attacker.example", "/\n/attacker.example", "javascript:alert(1)"])
    assert.equal(safePath(bad), "/");
});
