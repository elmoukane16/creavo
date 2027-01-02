import type { Column, SheetLanguage } from "./format.ts";
import type { KnownTab, SheetConnection, SheetTab } from "./types.ts";

/**
 * Where the merchant was in "Add a Sheet". An iPhone closes the app while they paste the code in Google Sheets, so the window is
 * kept on this device and opens again at the same step. Nothing secret: the code only works together with their own account.
 * It opens again only when STORAVID itself was left in the middle of a step, for a short time, and for the same Sheet.
 */
export interface SheetDraft {
  owner: string; connectionId: string | null; /** The Sheet the connection had when the window was opened. */ sheet: string | null;
  step: number; store: string; link: string; code: string | null;
  found: { title: string; tabs: SheetTab[]; known: Record<string, KnownTab> } | null; columns: Column[]; language: SheetLanguage; tab: string; made: string | null;
  /** When STORAVID was left with the window open; null while it is on screen. */
  leftAt: number | null;
}
const KEY = "storavid-sheet-steps";
/** Left for longer than this, the window does not open again. */
export const RETURN = 30 * 60_000;

/** The window to open again, or null. Anything that may not open again is forgotten at once. */
export function readDraft(now = Date.now()): SheetDraft | null {
  const d = kept();
  if (d?.leftAt && now >= d.leftAt && now - d.leftAt < RETURN) return d;
  if (d) clearDraft();
  return null;
}
function kept(): SheetDraft | null { try { return JSON.parse(localStorage.getItem(KEY) ?? "null") as SheetDraft | null; } catch { return null; } }
export function saveDraft(d: SheetDraft) { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { /* private browsing */ } }
/** Left now, or back (null). Closing a page that was already in the background does not start the time again. */
export function markDraft(leftAt: number | null) { const d = kept(); if (d) saveDraft({ ...d, leftAt: leftAt && (d.leftAt ?? leftAt) }); }
export function clearDraft() { try { localStorage.removeItem(KEY); } catch { /* nothing kept */ } }
/** The app was closed by the phone while the window was open, and is now opened again. */
export const cameBack = (now = Date.now()) => readDraft(now) !== null;

/** Still the same account, the same Sheet and the same store. `asked` is the store a link on this visit asks for. */
export function draftFits(d: SheetDraft, owner: string, connections: Pick<SheetConnection, "id" | "storeId" | "spreadsheetId">[], asked: string | null) {
  if (d.owner !== owner) return false;
  if (d.connectionId) return !asked && connections.some((c) => c.id === d.connectionId && c.spreadsheetId === d.sheet);
  // A new Sheet: its store must still be free, unless this very window has just connected it.
  return (!asked || asked === d.store) && !connections.some((c) => c.id !== d.made && (c.storeId ?? "none") === d.store);
}
