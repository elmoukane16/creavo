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
  assert.deepEqual(phoneTabs.map((t) => t.href), ["/", "/orders", "/customers", "/products", "/ugc-studio", "/landing-pages"]);
  for (const t of phoneTabs) {
    assert.ok(allNavItems.some((i) => i.href === t.href && i.icon === t.icon));
    for (const name of Object.values(t.tab)) assert.ok(name.length <= 10, name);
  }
});
