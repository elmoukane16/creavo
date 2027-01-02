import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { cameBack, clearDraft, draftFits, markDraft, readDraft, saveDraft, type SheetDraft } from "../src/lib/sheets/draft.ts";

const box = new Map<string, string>();
(globalThis as { localStorage?: unknown }).localStorage = { getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => void box.set(k, v), removeItem: (k: string) => void box.delete(k) };
const MINUTE = 60_000, draft = (o: Partial<SheetDraft> = {}): SheetDraft => ({ owner: "a", connectionId: null, sheet: null, step: 2, store: "s1", link: "", code: null, found: null, columns: [], language: "en", tab: "", made: null, leftAt: null, ...o });
beforeEach(() => box.clear());

test("a window that STORAVID was never left with does not open again", () => {
  saveDraft(draft()); assert.equal(readDraft(), null); assert.equal(box.size, 0, "and is forgotten");
});
test("left in the middle: opens again for 30 minutes, then never", () => {
  const now = Date.now();
  saveDraft(draft()); markDraft(now); assert.equal(readDraft(now + 29 * MINUTE)?.step, 2); assert.equal(cameBack(now + 29 * MINUTE), true);
  assert.equal(readDraft(now + 30 * MINUTE), null); assert.equal(readDraft(now + MINUTE), null, "forgotten for good");
});
test("closed, cancelled or finished: leaving afterwards brings nothing back", () => {
  saveDraft(draft()); clearDraft(); markDraft(Date.now()); assert.equal(readDraft(), null);
});
test("back on the page in time: the clock stops", () => {
  saveDraft(draft()); markDraft(Date.now()); markDraft(null); assert.equal(readDraft(), null);
});
test("the page is closed long after it was left: the time still counts from when it was left", () => {
  const now = Date.now(); saveDraft(draft()); markDraft(now - 31 * MINUTE); markDraft(now); assert.equal(readDraft(now), null);
});
test("only for the same account, the same Sheet and the same store", () => {
  const connections = [{ id: "c1", storeId: "s2", spreadsheetId: "x" }], edit = draft({ connectionId: "c1", sheet: "x", store: "s2" });
  assert.equal(draftFits(edit, "a", connections, null), true);
  assert.equal(draftFits(edit, "b", connections, null), false);
  assert.equal(draftFits(edit, "a", [{ ...connections[0], spreadsheetId: "y" }], null), false, "connected to another Sheet since");
  assert.equal(draftFits(edit, "a", [], null), false, "disconnected since");
  assert.equal(draftFits(draft(), "a", connections, null), true); assert.equal(draftFits(draft(), "a", connections, "s1"), true);
  assert.equal(draftFits(draft(), "a", connections, "s3"), false, "another store was asked for");
  assert.equal(draftFits(draft({ store: "s2" }), "a", connections, null), false, "that store has a Sheet by now");
  assert.equal(draftFits(draft({ store: "s2", made: "c1" }), "a", connections, null), true, "connected by this window, old orders not answered yet");
});
