import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { HIDDEN, isHidden } from "../src/config/hidden.ts";
import { allNavItems, findNavItem, navGroups, ownerItem, phoneTabs } from "../src/config/nav.ts";

const page = (href: string) => `src/app/(dashboard)${href === "/" ? "" : href}/page.tsx`;

test("every menu entry opens a page that exists", () => {
  for (const item of [...allNavItems, ownerItem]) assert.ok(existsSync(page(item.href)), `${item.label} has no page at ${page(item.href)}`);
});

test("no destination is listed twice", () => {
  const hrefs = [...allNavItems, ownerItem].map((i) => i.href);
  assert.equal(new Set(hrefs).size, hrefs.length);
});

test("the owner page is kept out of the menu everyone gets", () => {
  assert.ok(navGroups.every((g) => g.items.every((i) => i.href !== ownerItem.href)));
});

test("a page inside a section highlights that section", () => {
  assert.equal(findNavItem("/landing-pages/abc")?.href, "/landing-pages");
  assert.equal(findNavItem("/")?.href, "/");
});

test("the phone tabs are real menu pages with short names", () => {
  assert.deepEqual(phoneTabs.map((t) => t.href), ["/", "/orders", "/customers", "/products", "/landing-pages", "/stores"]);
  for (const t of phoneTabs) {
    assert.ok(allNavItems.some((i) => i.href === t.href && i.icon === t.icon));
    for (const name of Object.values(t.tab)) { const words = name.split(" "); assert.ok(words.length <= 2 && words.every((w) => w.length <= 10), name); } // two short lines at most
  }
});

test("tools that are not ready are in no menu, and the daily ones are", () => {
  assert.deepEqual(allNavItems.filter((i) => isHidden(i.href)), []);
  for (const href of HIDDEN) assert.ok(existsSync(page(href)), `${href} is still in the code`);
  const daily = ["/", "/products", "/orders", "/customers", "/stores", "/landing-pages", "/analytics", "/research", "/media", "/settings", "/integrations/google-sheets"];
  assert.deepEqual(allNavItems.map((i) => i.href).sort(), [...daily].sort());
  assert.ok(!isHidden("/landing-pages/abc") && isHidden("/ugc-studio") && isHidden("/launch/x"));
});
