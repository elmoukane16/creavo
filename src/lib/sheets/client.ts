import { browserClient } from "@/lib/supabase/client";
import { supabaseEnabled } from "@/lib/supabase/env";
import { fromRow } from "@/lib/supabase/rows";
import { sheetError, type SheetConnection, type SheetJob } from "./types.ts";

function db() {
  if (!supabaseEnabled) throw new Error("Accounts are not set up, so nothing can be saved.");
  return browserClient();
}
/** The tables arrive with migration 0017. Until then the page says so. */
function fail(error: { code?: string }): never {
  if (error.code === "42P01" || error.code === "PGRST205") throw new Error("Google Sheets needs a database update before it can be used.");
  throw new Error("Could not load your Google Sheets.");
}

/** The merchant's own connections: Row Level Security limits both lists to the signed-in account. */
export async function listConnections(): Promise<SheetConnection[]> {
  const { data, error } = await db().from("sheet_connections").select("id,store_id,spreadsheet_id,title,tab_id,tab_name,language,columns,state,error,last_synced_at,created_at").order("created_at");
  if (error) fail(error);
  return data.map((r) => fromRow<SheetConnection>(r));
}
export async function listWaiting(): Promise<SheetJob[]> {
  const { data, error } = await db().from("sheet_jobs").select("id,connection_id,tries,next_at,error").order("id").limit(1000);
  if (error) fail(error);
  return data.map((r) => fromRow<SheetJob>(r));
}

/** Who is signed in on this device. */
export const accountId = async () => (await db().auth.getSession()).data.session?.user.id ?? null;

/** Asks the site. A refusal becomes an error whose message explains what to do. */
export async function askSheets<T = object>(action: string, body?: object): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api/sheets/${action}`, body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : undefined);
  } catch { throw new Error(sheetError("service_unavailable")); }
  const answer = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok || answer.error) throw new Error(sheetError(answer.error ?? "service_unavailable"));
  return answer;
}

export const sheetLink = (c: Pick<SheetConnection, "spreadsheetId" | "tabId">) => `https://docs.google.com/spreadsheets/d/${c.spreadsheetId}/edit#gid=${c.tabId}`;
