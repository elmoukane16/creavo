import type { Column } from "./format.ts";
import type { SheetTab } from "./types.ts";

/**
 * Where the merchant was in "Add a Sheet". An iPhone closes the app while they paste the code in Google Sheets, so the window is
 * kept on this device and opens again at the same step. Nothing secret: the code only works together with their own account.
 */
export interface SheetDraft {
  owner: string; connectionId: string | null; step: number; store: string; link: string; code: string | null;
  found: { title: string; tabs: SheetTab[]; known: Record<string, Column[]> } | null; columns: Column[]; tab: string; made: string | null;
  /** When the app was left with the window open; null while it is on screen. */
  leftAt: number | null; savedAt: number;
}
const KEY = "storavid-sheet-steps";
/** A code lasts a day, and so does this. */
const DAY = 86_400_000;
/** Later than this, opening STORAVID shows the dashboard as usual. */
const RETURN = 3_600_000;

export function readDraft(now = Date.now()): SheetDraft | null {
  try {
    const d = JSON.parse(localStorage.getItem(KEY) ?? "null") as SheetDraft | null;
    if (d && now - d.savedAt < DAY) return d;
    if (d) localStorage.removeItem(KEY);
  } catch { /* nothing kept */ }
  return null;
}
export function saveDraft(d: Omit<SheetDraft, "savedAt">) { try { localStorage.setItem(KEY, JSON.stringify({ ...d, savedAt: Date.now() })); } catch { /* private browsing */ } }
export function markDraft(leftAt: number | null) { const d = readDraft(); if (d) try { localStorage.setItem(KEY, JSON.stringify({ ...d, leftAt })); } catch { /* private browsing */ } }
export function clearDraft() { try { localStorage.removeItem(KEY); } catch { /* nothing kept */ } }
/** The app was closed by the phone while the window was open, and is now opened again. */
export const cameBack = (now = Date.now()) => { const d = readDraft(now); return Boolean(d?.leftAt && now - d.leftAt < RETURN); };
