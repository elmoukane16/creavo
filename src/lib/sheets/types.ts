import type { Column, SheetLanguage } from "./format.ts";

export interface SheetConnection {
  id: string; storeId: string | null; spreadsheetId: string; title: string; tabId: number; tabName: string; language: SheetLanguage; columns: Column[];
  state: "connected" | "error" | "paused"; error: string; lastSyncedAt: string | null; createdAt: string;
}
export interface SheetJob { id: number; connectionId: string; tries: number; nextAt: string | null; error: string }
/** A tab STORAVID already wrote in: its columns and the language of its statuses. */
export interface KnownTab { columns: Column[]; language: SheetLanguage }
export interface SheetTab { id: number; name: string }

/** Every problem, said so the merchant knows what to do. Kept in the database as its short name. */
export const SHEET_ERRORS: Record<string, string> = {
  bad_link: "This is not a Google Sheets link. Copy the address of your Sheet, which starts with https://docs.google.com/spreadsheets/",
  no_access: "STORAVID cannot open this Sheet. Share it with the STORAVID email address, as Editor.",
  not_editor: "STORAVID can read this Sheet but not write in it. Change its access to Editor.",
  code_missing: "The code was not found in this Sheet. Paste it in an empty cell, wait a few seconds, then try again.",
  code_expired: "This code has expired. Start again to get a new one.",
  too_many: "Too many tries today. Try again tomorrow.",
  sheet_taken: "This Sheet is already connected to another STORAVID account.",
  not_proven: "Paste the code in the Sheet first.",
  store_taken: "This store already has a Google Sheet.",
  store_unknown: "This store no longer exists.",
  tab_taken: "This tab already receives the orders of another store. Choose another tab.",
  tab_missing: "The tab was deleted from the Sheet. Press Edit to choose another one.",
  tab_not_empty: "This tab already contains other data. Choose an empty tab, so nothing is overwritten.",
  headers_changed: "A column title was changed or deleted on the first line. Put it back as it was, or choose an empty tab.",
  sheet_moving: "The Sheet was being sorted or changed at the same moment. STORAVID will try again on its own.",
  sheet_busy: "Orders are being sent to this Sheet right now. Try again in a few seconds.",
  layout_refused: "Google refused to rearrange this tab, for example because of merged cells. Choose “New tab” instead.",
  title_taken: "Another column of this tab already has one of these titles. Choose a different title.",
  title_twice: "Two columns have the same title. Give each one its own.",
  title_empty: "Every column needs a title.",
  order_id_needed: "The order number column is needed: it is how STORAVID finds the right line.",
  columns_wrong: "These columns could not be read. Close the window and try again.",
  google_busy: "Google asked STORAVID to slow down. It will try again on its own.",
  google_down: "Google does not answer. Your orders are safe in STORAVID, and will be sent again on their own.",
  key_missing: "Google Sheets is not switched on yet.",
  key_refused: "Google refused the STORAVID key. Contact STORAVID support.",
  not_found: "This connection no longer exists.",
  service_unavailable: "STORAVID does not answer. Try again in a moment.",
  sign_in_required: "Your session has ended. Sign in again.",
};
export const sheetError = (code: string) => SHEET_ERRORS[code] ?? SHEET_ERRORS.service_unavailable;
