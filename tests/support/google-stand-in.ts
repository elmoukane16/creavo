/**
 * TEST ONLY. A small Google Sheets on this computer: same addresses, same answers and same refusals as the real one for what
 * STORAVID asks. Cells keep the type they were sent with; a text read as a formula would show up as { formula }.
 */
import { createServer } from "node:http";
import { createVerify, generateKeyPairSync } from "node:crypto";
import { once } from "node:events";

type Cell = string | number | boolean | { formula: string };
export interface FakeTab { id: number; title: string; rows: number; columns: number; cells: Cell[][]; text?: number[] }
export interface FakeSheet { title: string; /** What the STORAVID address may do. */ access: "editor" | "reader" | "none"; tabs: FakeTab[] }
export const newTab = (id: number, title: string, cells: Cell[][] = []): FakeTab => ({ id, title, rows: 1000, columns: 26, cells });

export const EMAIL = "storavid-test@stand-in.iam.gserviceaccount.com";

export async function startGoogle(port = 0) {
  const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const sheets = new Map<string, FakeSheet>();
  /** ok, down (no answer that helps), busy, or lost: the change is made but the answer never arrives. */
  const google = { mode: "ok" as "ok" | "down" | "busy" | "lost", requests: 0, slow: 0,
    /** Runs once, just before the next change is made: what a merchant does in that very instant. */ justBefore: null as null | ((s: FakeSheet) => void) };

  const server = createServer(async (req, res) => {
    const chunks: Buffer[] = [];
    for await (const c of req) chunks.push(c as Buffer);
    const raw = Buffer.concat(chunks).toString();
    const send = (status: number, body: unknown) => res.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(body));
    const url = new URL(req.url ?? "/", "http://google");
    // For a person looking at the pages by hand: what the Sheets contain, and a way to change them.
    if (url.pathname === "/test/sheets") {
      if (req.method === "POST") for (const [id, s] of Object.entries(JSON.parse(raw) as Record<string, FakeSheet>)) sheets.set(id, s);
      return send(200, Object.fromEntries(sheets));
    }
    if (url.pathname === "/test/mode") { google.mode = url.searchParams.get("is") as typeof google.mode; return send(200, {}); }
    google.requests++;
    if (google.slow) await new Promise((r) => setTimeout(r, google.slow));
    if (google.mode === "down") return send(503, { error: { status: "UNAVAILABLE" } });
    if (google.mode === "busy" && url.pathname !== "/token") return send(429, { error: { status: "RESOURCE_EXHAUSTED" } });
    if (url.pathname === "/token") {
      const [h, b, s] = (new URLSearchParams(raw).get("assertion") ?? "").split(".");
      const good = createVerify("RSA-SHA256").update(`${h}.${b}`).verify(publicKey, s ?? "", "base64url");
      return good ? send(200, { access_token: "stand-in", expires_in: 3600 }) : send(400, { error: "invalid_grant" });
    }
    if (req.headers.authorization !== "Bearer stand-in") return send(401, {});
    const [, id, what] = /^\/v4\/spreadsheets\/([^/:]+)(.*)$/.exec(decodeURIComponent(url.pathname)) ?? [];
    const sheet = sheets.get(id);
    if (!sheet) return send(404, { error: { status: "NOT_FOUND" } });
    const writes = req.method === "POST";
    if (sheet.access === "none" || (writes && !/ByDataFilter$/.test(what) && sheet.access === "reader")) return send(403, { error: { status: "PERMISSION_DENIED" } });
    const body = raw ? JSON.parse(raw) : null;
    /** 'Tab'!A1:M5 as numbers, refused when it leaves the tab, as Google does. */
    const area = (range: string) => {
      const [, name, c1, r1, c2, r2] = /^'((?:[^']|'')*)'!([A-Z]+)(\d+)(?::([A-Z]+)(\d+))?$/.exec(range) ?? [];
      const tab = sheet.tabs.find((t) => t.title === name?.replace(/''/g, "'"));
      const n = (l: string) => [...l].reduce((a, x) => a * 26 + x.charCodeAt(0) - 64, 0);
      if (!tab) throw new Error(`Unable to parse range: ${range}`);
      const a = { tab, x1: n(c1) - 1, y1: Number(r1) - 1, x2: n(c2 ?? c1) - 1, y2: Number(r2 ?? r1) - 1 };
      if (a.x2 >= tab.columns || a.y2 >= tab.rows) throw new Error(`Range (${range}) exceeds grid limits`);
      return a;
    };
    const typed = (v: Cell, option: string): Cell => (option === "RAW" || typeof v !== "string" ? v : /^[=+]/.test(v) ? { formula: v } : v);
    const put = (range: string, values: (Cell | null)[][], option: string) => {
      const a = area(range);
      values.forEach((row, y) => row.forEach((v, x) => { if (v !== null) (a.tab.cells[a.y1 + y] ??= [])[a.x1 + x] = typed(v, option); }));
    };
    try {
      let answer: unknown = {};
      if (what === "") answer = { properties: { title: sheet.title }, sheets: sheet.tabs.map((t) => ({ properties: { sheetId: t.id, title: t.title, sheetType: "GRID", gridProperties: { rowCount: t.rows, columnCount: t.columns } } })) };
      else if (what === "/values:batchGet") {
        answer = { valueRanges: url.searchParams.getAll("ranges").map((range) => {
          const a = area(range), rows: Cell[][] = [];
          for (let y = a.y1; y <= a.y2 && y < a.tab.cells.length; y++) {
            const row = Array.from({ length: a.x2 - a.x1 + 1 }, (_, x) => a.tab.cells[y]?.[a.x1 + x] ?? "");
            while (row.length && row.at(-1) === "") row.pop();
            rows.push(row);
          }
          while (rows.length && !rows.at(-1)!.length) rows.pop();
          return rows.length ? { range, values: rows } : { range };
        }) };
      } else if (what === "/values:batchGetByDataFilter") {
        const tab = sheet.tabs.find((t) => t.id === body.dataFilters[0].gridRange.sheetId);
        if (!tab) throw new Error("No grid with id");
        const rows = Array.from({ length: tab.cells.length }, (_, y) => { const r = Array.from({ length: tab.cells[y]?.length ?? 0 }, (_, x) => tab.cells[y][x] ?? ""); while (r.length && r.at(-1) === "") r.pop(); return r; });
        while (rows.length && !rows.at(-1)!.length) rows.pop();
        answer = { valueRanges: [{ valueRange: { range: `'${tab.title.replace(/'/g, "''")}'!A1:Z${tab.rows}`, ...(rows.length ? { values: rows } : {}) } }] };
      } else if (what === "/values:batchUpdate") {
        google.justBefore?.(sheet); google.justBefore = null;
        for (const d of body.data) put(d.range, d.values, body.valueInputOption);
        if (body.includeValuesInResponse) answer = { responses: body.data.map((d: { range: string }) => { const a = area(d.range); return { updatedData: { values: Array.from({ length: a.y2 - a.y1 + 1 }, (_, y) => Array.from({ length: a.x2 - a.x1 + 1 }, (_, x) => a.tab.cells[a.y1 + y]?.[a.x1 + x] ?? "")) } }; }) };
      }
      else if (what === "/values:batchClear") for (const r of body.ranges) { const a = area(r); for (let y = a.y1; y <= a.y2; y++) for (let x = a.x1; x <= a.x2; x++) if (a.tab.cells[y]) a.tab.cells[y][x] = ""; }
      else if (/^\/values\/.*:append$/.test(what)) {
        if (url.searchParams.get("insertDataOption") !== "INSERT_ROWS") throw new Error("this stand-in only inserts");
        const a = area(what.slice(8, -7));
        let end = a.y1; // the end of the table that starts at the titles
        while (a.tab.cells[end]?.some((c) => c !== "" && c !== undefined)) end++;
        a.tab.cells.splice(end, 0, ...body.values.map((r: Cell[]) => r.map((v) => typed(v ?? "", url.searchParams.get("valueInputOption")!))));
        a.tab.rows += body.values.length;
      } else if (what === ":batchUpdate") {
        // All or nothing, like the real one: the work is done on a copy.
        const tabs = structuredClone(sheet.tabs), tab = (tid: number) => { const t = tabs.find((x) => x.id === tid); if (!t) throw new Error("No grid with id"); return t; };
        const replies: object[] = [];
        for (const q of body.requests) {
          let reply: object = {};
          if (q.addSheet) { const p = q.addSheet.properties; if (tabs.some((t) => t.title === p.title || t.id === p.sheetId)) throw new Error("already exists"); tabs.push({ ...newTab(p.sheetId, p.title), columns: p.gridProperties.columnCount }); reply = { addSheet: { properties: p } }; }
          else if (q.appendDimension) tab(q.appendDimension.sheetId).columns += q.appendDimension.length;
          else if (q.insertDimension) { const { sheetId, startIndex: i } = q.insertDimension.range, t = tab(sheetId); t.columns++; t.cells.forEach((r) => { if (r) { while (r.length < i) r.push(""); r.splice(i, 0, ""); } }); }
          else if (q.moveDimension) { const { source: { sheetId, startIndex: from }, destinationIndex: to } = q.moveDimension, t = tab(sheetId); t.cells.forEach((r) => { if (r) { while (r.length <= Math.max(from, to)) r.push(""); const [c] = r.splice(from, 1); r.splice(to > from ? to - 1 : to, 0, c ?? ""); } }); }
          else if (q.updateCells) { const { sheetId, startColumnIndex: x, startRowIndex: y } = q.updateCells.range, t = tab(sheetId); if (x >= t.columns) throw new Error("exceeds grid limits"); const row = (t.cells[y] ??= []); while (row.length < x) row.push(""); row[x] = q.updateCells.rows[0].values[0].userEnteredValue.stringValue; }
          else if (q.repeatCell) { if (q.repeatCell.cell.userEnteredFormat.numberFormat?.type === "TEXT") (tab(q.repeatCell.range.sheetId).text ??= []).push(q.repeatCell.range.startColumnIndex); }
          else if (!q.updateSheetProperties) throw new Error(`Unknown request ${Object.keys(q)}`);
          replies.push(reply);
        }
        // The same objects as before, so a test that holds a tab sees the change.
        tabs.forEach((t, i) => { if (sheet.tabs[i]) Object.assign(sheet.tabs[i], t); else sheet.tabs.push(t); });
        answer = { replies };
      } else return send(404, {});
      if (google.mode === "lost" && writes) return void req.socket.destroy();
      send(200, answer);
    } catch (e) { send(400, { error: { status: "INVALID_ARGUMENT", message: String(e) } }); }
  });
  server.listen(port, "127.0.0.1");
  await once(server, "listening");
  const address = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
  return {
    sheets, google, url: address,
    /** What a real key file contains, made up for this run. */
    key: JSON.stringify({ type: "service_account", client_email: EMAIL, private_key: privateKey.export({ type: "pkcs8", format: "pem" }) }),
    stop: () => new Promise<void>((done) => { server.closeAllConnections(); server.close(() => done()); }),
  };
}

/** Does what pg_net does online: carries what the database asks for to the app, after the order is saved. */
export async function carryCalls(db: { exec: (sql: string) => Promise<unknown>; query: (sql: string) => Promise<{ rows: unknown[] }> }, app: () => string) {
  await db.exec(`create schema net; create table net.calls (url text, body jsonb, secret text);
    create function net.http_post(url text, body jsonb, headers jsonb, timeout_milliseconds integer) returns bigint language sql security definer as $$ insert into net.calls values (url, body, headers->>'x-hook-secret'); select 1::bigint $$;
    grant usage on schema net to public;`);
  setInterval(async () => {
    const { rows } = await db.query("delete from net.calls returning *").catch(() => ({ rows: [] }));
    for (const c of rows as { url: string; body: object; secret: string }[]) void fetch(app() + new URL(c.url).pathname, { method: "POST", headers: { "content-type": "application/json", "x-hook-secret": c.secret }, body: JSON.stringify(c.body) }).catch(() => {});
  }, 500).unref();
}
