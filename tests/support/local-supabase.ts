/**
 * TEST ONLY. A stand-in for Supabase that runs on this computer, in memory, and forgets everything when it stops.
 * It applies the real files in supabase/migrations to an in-process Postgres (PGlite), so table limits and
 * Row Level Security are the real ones. Only sign-in, file storage and the REST layer are imitated.
 */
import { generateKeyPairSync, randomUUID, sign, verify } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { createServer, type IncomingMessage } from "node:http";
import { PGlite, type Transaction } from "@electric-sql/pglite";

export const ANON_KEY = "local-anon-key";
export const SERVICE_KEY = "local-service-key";
export const OWNER = { id: "00000000-0000-4000-8000-00000000000a", email: "owner@test.local" };
export const MERCHANT = { id: "00000000-0000-4000-8000-00000000000b", email: "merchant@test.local" };
/** Works only on this stand-in. */
export const LOCAL_PASSWORD = "local-test-only";
/** People who sign up during a test are added here, with their own password, and must open the link in their email first. */
const USERS: { id: string; email: string; password?: string; confirmed?: boolean; user_metadata?: object }[] = [OWNER, MERCHANT];

const PLATFORM = `
  create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
  create schema auth;
  create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb default '{}');
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
  create schema storage;
  create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (id serial primary key, bucket_id text, name text);
  alter table storage.objects enable row level security;
  create function storage.foldername(name text) returns text[] language sql immutable as $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
  grant usage on schema public, auth, storage to anon, authenticated, service_role;
  grant all on all tables in schema storage to anon, authenticated, service_role;
  grant usage on all sequences in schema storage to anon, authenticated, service_role;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
`;

const ident = (name: string) => {
  if (!/^[a-z_][a-z0-9_]*$/.test(name)) throw new Error(`Unexpected name: ${name}`);
  return `"${name}"`;
};
const b64 = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
/** Signed like the live project's sessions (ES256), so the app's own signature check is the one under test. */
const keys = generateKeyPairSync("ec", { namedCurve: "P-256" });
const JWK = { ...keys.publicKey.export({ format: "jwk" }), kid: "local", alg: "ES256", use: "sig", key_ops: ["verify"] };
export const tokenFor = (id: string, email = "", seconds = 86_400) => {
  const now = Math.floor(Date.now() / 1000);
  const body = `${b64({ alg: "ES256", typ: "JWT", kid: "local" })}.${b64({ sub: id, email, role: "authenticated", aud: "authenticated", iat: now, exp: now + seconds })}`;
  return `${body}.${sign("sha256", Buffer.from(body), { key: keys.privateKey, dsaEncoding: "ieee-p1363" }).toString("base64url")}`;
};
/** Like the live project: only a token with the right signature that has not ended belongs to anyone. */
const userOf = (req: IncomingMessage) => {
  const [head, body, signature] = (req.headers.authorization ?? "").replace("Bearer ", "").split(".");
  if (!signature || !verify("sha256", Buffer.from(`${head}.${body}`), { key: keys.publicKey, dsaEncoding: "ieee-p1363" }, Buffer.from(signature, "base64url"))) return undefined;
  const claims = JSON.parse(Buffer.from(body, "base64url").toString());
  return claims.exp * 1000 > Date.now() ? USERS.find((u) => claims.sub === u.id) : undefined;
};

/** Filters such as `id=eq.5`, turned into a parameterised WHERE. */
function where(params: URLSearchParams, values: unknown[]) {
  const operators: Record<string, string> = { eq: "=", neq: "<>", gte: ">=", lte: "<=", gt: ">", lt: "<" };
  const parts: string[] = [];
  for (const [key, raw] of params) {
    if (["select", "order", "limit", "offset", "on_conflict", "columns"].includes(key)) continue;
    const [, op, value] = /^([a-z]+)\.([\s\S]*)$/.exec(raw) ?? [];
    if (op === "is" && value === "null") parts.push(`${ident(key)} is null`);
    else if (operators[op]) { values.push(value); parts.push(`${ident(key)}::text ${operators[op]} $${values.length}::text`); }
    else throw new Error(`The stand-in does not support ${key}=${raw}`);
  }
  // Text comparison is wrong for dates, so those compare as dates.
  return parts.length ? ` where ${parts.map((p) => p.replace(/^("[a-z_]+_at")::text (.+)::text$/, "$1 $2::timestamptz")).join(" and ")}` : "";
}

/** `upTo` stops before later migrations, to test new code on a database that has not been updated yet. */
export async function startLocalSupabase(port = 0, upTo = "9999") {
  // Plain dates travel as "2026-12-31", exactly as Supabase sends them.
  const db = new PGlite({ parsers: { 1082: (value: string) => value } });
  await db.exec(PLATFORM);
  const folder = new URL("../../supabase/migrations/", import.meta.url);
  for (const file of readdirSync(folder).sort().filter((f) => f.slice(0, 4) <= upTo)) await db.exec(readFileSync(new URL(file, folder), "utf8"));
  for (const u of USERS) await db.query("insert into auth.users (id, email) values ($1, $2)", [u.id, u.email]);
  const files = new Map<string, { type: string; body: Buffer }>();
  /** Lets a test make one kind of request fail, for example "POST landing_pages". */
  const failing = new Set<string>();

  const server = createServer(async (req, res) => {
    const url = new URL(req.url ?? "/", "http://localhost");
    const chunks: Buffer[] = [];
    for await (const c of req) chunks.push(c as Buffer);
    const raw = Buffer.concat(chunks);
    const cors = { "Access-Control-Allow-Origin": req.headers.origin ?? "*", "Access-Control-Allow-Headers": req.headers["access-control-request-headers"] ?? "*", "Access-Control-Allow-Methods": "GET,HEAD,POST,PATCH,PUT,DELETE", "Access-Control-Expose-Headers": "*" };
    const send = (status: number, body?: unknown, headers = {}) => res.writeHead(status, { "Content-Type": "application/json", ...cors, ...headers }).end(body === undefined || req.method === "HEAD" ? undefined : JSON.stringify(body));
    const json = () => (raw.length ? JSON.parse(raw.toString()) : null);
    const user = userOf(req);
    const role = req.headers.apikey === SERVICE_KEY ? "service_role" : user ? "authenticated" : "anon";
    const asCaller = <T,>(work: (tx: Transaction) => Promise<T>) => db.transaction(async (tx) => {
      await tx.query("select set_config('test.uid', $1, true), set_config('request.headers', $2, true)", [user?.id ?? "", JSON.stringify({ "cf-connecting-ip": req.headers["cf-connecting-ip"] ?? "" })]);
      await tx.exec(`set local role ${role}`);
      return work(tx);
    });

    try {
      if (req.method === "OPTIONS") return send(204);

      if (url.pathname === "/auth/v1/.well-known/jwks.json") return send(200, { keys: [JWK] });
      if (url.pathname === "/auth/v1/token") {
        const body = json();
        const found = body.refresh_token ? USERS.find((u) => u.id === body.refresh_token) : USERS.find((u) => u.email === body.email && body.password === (u.password ?? LOCAL_PASSWORD));
        if (!found) return send(400, { code: "invalid_credentials", message: "Invalid login credentials" });
        if (found.confirmed === false) return send(400, { code: "email_not_confirmed", message: "Email not confirmed" });
        return send(200, { access_token: tokenFor(found.id, found.email), refresh_token: found.id, token_type: "bearer", expires_in: 86_400, expires_at: Math.floor(Date.now() / 1000) + 86_400, user: { ...found, aud: "authenticated", app_metadata: {}, user_metadata: {} } });
      }
      if (url.pathname === "/auth/v1/signup") {
        const body = json();
        const person = { id: randomUUID(), email: String(body.email), password: String(body.password), confirmed: false, user_metadata: body.data ?? {} };
        USERS.push(person);
        await db.query("insert into auth.users (id, email) values ($1, $2)", [person.id, person.email]);
        return send(200, { id: person.id, email: person.email, aud: "authenticated", confirmation_sent_at: new Date().toISOString(), app_metadata: {}, user_metadata: person.user_metadata, identities: [{ id: person.id }] });
      }
      // What opening the link in the email does.
      if (url.pathname === "/test/confirm") { for (const u of USERS) if (u.email === url.searchParams.get("email")) u.confirmed = true; return send(200, {}); }
      if (url.pathname === "/auth/v1/user") return user ? send(200, { ...user, aud: "authenticated", app_metadata: {}, user_metadata: {} }) : send(401, { message: "Not signed in" });
      if (url.pathname === "/auth/v1/logout") return send(204);

      const [, area, , ...rest] = url.pathname.split("/").map(decodeURIComponent);
      if (area === "storage") {
        const [kind, second, third, ...more] = rest;
        if (kind === "object" && second === "sign" && req.method === "GET") {
          const file = files.get([third, ...more].join("/"));
          return file ? res.writeHead(200, { "Content-Type": file.type, ...cors }).end(file.body) : send(404, {});
        }
        if (kind === "object" && second === "public") {
          const file = files.get([third, ...more].join("/"));
          return file ? res.writeHead(200, { "Content-Type": file.type, "Cache-Control": "max-age=31536000", ...cors }).end(file.body) : send(404, {});
        }
        if (kind === "object" && second === "sign") {
          const visible = new Set((await asCaller((tx) => tx.query<{ name: string }>("select name from storage.objects where bucket_id = $1", [third]))).rows.map((r) => r.name));
          return send(200, (json().paths as string[]).map((path) => (visible.has(path) ? { path, error: null, signedURL: `/object/sign/${third}/${path}?token=local` } : { path, error: "Not found", signedURL: null })));
        }
        if (kind === "object" && req.method === "DELETE") {
          for (const name of json().prefixes as string[]) {
            const gone = await asCaller((tx) => tx.query("delete from storage.objects where bucket_id = $1 and name = $2 returning id", [second, name]));
            if (gone.rows.length) files.delete(`${second}/${name}`);
          }
          return send(200, []);
        }
        if (kind === "object") {
          const name = [third, ...more].join("/");
          await asCaller(async (tx) => {
            await tx.query("delete from storage.objects where bucket_id = $1 and name = $2", [second, name]);
            await tx.query("insert into storage.objects (bucket_id, name) values ($1, $2)", [second, name]);
          });
          const type = req.headers["content-type"] ?? "";
          let body = raw;
          let fileType = type;
          if (type.startsWith("multipart/")) {
            const form = await new Response(new Uint8Array(raw), { headers: { "Content-Type": type } }).formData();
            const file = [...form.values()].find((v) => typeof v !== "string") as File;
            body = Buffer.from(await file.arrayBuffer());
            fileType = file.type;
          }
          files.set(`${second}/${name}`, { type: fileType, body });
          return send(200, { Id: name, Key: `${second}/${name}` });
        }
      }

      if (area === "rest" && rest[0] === "rpc") {
        const args = json() ?? {};
        const names = Object.keys(args);
        const list = names.map((n, i) => `${ident(n)} => $${i + 1}`).join(", ");
        const result = await asCaller((tx) => tx.query<{ value: unknown }>(`select to_jsonb(public.${ident(rest[1])}(${list})) as value`, names.map((n) => args[n])));
        return send(200, result.rows.length === 1 ? result.rows[0].value : result.rows.map((r) => r.value));
      }

      if (area === "rest") {
        const table = `public.${ident(rest[0])}`;
        if (failing.has(`${req.method} ${rest[0]}`)) return send(500, { code: "TEST", message: "Failure requested by a test" });
        const prefer = String(req.headers.prefer ?? "");
        const values: unknown[] = [];
        let sql: string;
        if (req.method === "GET" || req.method === "HEAD") {
          const order = url.searchParams.getAll("order").flatMap((o) => o.split(",")).map((o) => { const [c, d] = o.split("."); return `${ident(c)} ${d === "desc" ? "desc" : "asc"}`; });
          // Named columns are really asked for, so a missing one fails as it does in Supabase.
          const wanted = url.searchParams.get("select") ?? "*";
          const columns = /^[a-z_]+(,[a-z_]+)*$/.test(wanted) ? wanted.split(",").map(ident).join(", ") : "*";
          sql = `select ${columns} from ${table}${where(url.searchParams, values)}${order.length ? ` order by ${order.join(", ")}` : ""}${url.searchParams.has("limit") ? ` limit ${Number(url.searchParams.get("limit"))}` : ""}${url.searchParams.has("offset") ? ` offset ${Number(url.searchParams.get("offset"))}` : ""}`;
        } else if (req.method === "DELETE") {
          sql = `delete from ${table}${where(url.searchParams, values)} returning *`;
        } else {
          const body = json();
          const records: Record<string, unknown>[] = Array.isArray(body) ? body : [body];
          const cols = Object.keys(records[0]).map(ident);
          if (req.method === "PATCH") {
            values.push(JSON.stringify(body));
            sql = `update ${table} set ${cols.map((c) => `${c} = (select r.${c} from json_populate_record(null::${table}, $1::json) r)`).join(", ")}${where(url.searchParams, values)} returning *`;
          } else {
            values.push(JSON.stringify(records));
            const key = (url.searchParams.get("on_conflict") ?? "id").split(",").map(ident).join(", ");
            const merge = prefer.includes("resolution=ignore-duplicates") ? ` on conflict (${key}) do nothing` : prefer.includes("resolution=merge-duplicates") ? ` on conflict (${key}) do update set ${cols.map((c) => `${c} = excluded.${c}`).join(", ")}` : "";
            sql = `insert into ${table} (${cols.join(", ")}) select ${cols.join(", ")} from json_populate_recordset(null::${table}, $1::json)${merge} returning *`;
          }
        }
        // Inserts without "return=representation" must not need read access, exactly as in Supabase.
        const wantsRows = req.method === "GET" || req.method === "HEAD" || prefer.includes("return=representation");
        const result = await asCaller((tx) => tx.query<Record<string, unknown>>(wantsRows ? sql : sql.replace(/ returning \*$/, ""), values));
        const range = { "Content-Range": `0-${Math.max(result.rows.length - 1, 0)}/${result.rows.length}` };
        if (!wantsRows) return send(201);
        if (String(req.headers.accept).includes("vnd.pgrst.object")) {
          return result.rows.length === 1 ? send(200, result.rows[0], range) : send(406, { code: "PGRST116", details: `The result contains ${result.rows.length} rows`, message: "Not a single row" });
        }
        return send(200, result.rows, range);
      }
      return send(404, { message: "Unknown address" });
    } catch (e) {
      const error = e as { code?: string; message?: string };
      return send(error.code === "42501" ? 403 : 400, { code: error.code ?? "TEST", message: error.message ?? "Failed" });
    }
  });
  await new Promise<void>((resolve) => server.listen(port, "127.0.0.1", resolve));
  const address = server.address() as { port: number };
  return {
    url: `http://127.0.0.1:${address.port}`, db, failing,
    async stop() { server.closeAllConnections(); await new Promise((r) => server.close(r)); await db.close(); },
  };
}
