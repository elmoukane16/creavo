import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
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
  assert.equal(phoneTabs.length, 5);
  for (const t of phoneTabs) {
    assert.ok(allNavItems.some((i) => i.href === t.href && i.icon === t.icon));
    assert.ok(t.tab.length <= 10, t.tab);
  }
});
