/** proxy.ts, run for real against the local stand-in: who gets a page of the merchant app, and who is sent to sign in. */
import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import { registerHooks } from "node:module";
import { after, before, test } from "node:test";
import { ANON_KEY, OWNER, startLocalSupabase, tokenFor } from "./support/local-supabase.ts";

const SRC = new URL("../src/", import.meta.url);
registerHooks({
  resolve: (name, context, next) => next(name.startsWith("@/") ? new URL(`${name.slice(2)}.ts`, SRC).href : name === "next/server" ? "next/server.js" : name, context),
});

let supabase: Awaited<ReturnType<typeof startLocalSupabase>>;
let visit: (path: string, token?: string, more?: object) => Promise<string>;

before(async () => {
  supabase = await startLocalSupabase(0);
  process.env.NEXT_PUBLIC_SUPABASE_URL = supabase.url;
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = ANON_KEY;
  const { proxy } = await import("../src/proxy.ts");
  const { NextRequest } = await import("next/server.js");
  visit = async (path, token, more = {}) => {
    const session = { access_token: token, refresh_token: "none", token_type: "bearer", expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id: OWNER.id }, ...more };
    const cookie = `sb-${new URL(supabase.url).hostname.split(".")[0]}-auth-token=base64-${Buffer.from(JSON.stringify(session)).toString("base64url")}`;
    const answer = await proxy(new NextRequest(`https://app.test${path}`, { headers: token ? { cookie } : {} }));
    return answer.headers.get("location")?.replace("https://app.test", "") ?? (answer.status === 503 ? "way out" : "page");
  };
});
after(() => supabase.stop());

const part = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
const claims = { sub: OWNER.id, role: "authenticated", aud: "authenticated", exp: Math.floor(Date.now() / 1000) + 3600 };
const forge = (head: object) => {
  const body = `${part(head)}.${part(claims)}`;
  return `${body}.${sign("sha256", Buffer.from(body), { key: generateKeyPairSync("ec", { namedCurve: "P-256" }).privateKey, dsaEncoding: "ieee-p1363" }).toString("base64url")}`;
};

test("a real session opens the app, and nobody else gets a page", async () => {
  assert.equal(await visit("/orders", tokenFor(OWNER.id)), "page");
  assert.equal(await visit("/orders"), "/sign-in?next=%2Forders");
});

test("a changed, forged or unsigned session is refused", async () => {
  const [head, , signature] = tokenFor(OWNER.id).split(".");
  assert.equal(await visit("/", `${head}.${part({ ...claims, sub: "someone-else" })}.${signature}`), "/sign-in");
  assert.equal(await visit("/", forge({ alg: "ES256", typ: "JWT", kid: "local" })), "/sign-in");
  assert.equal(await visit("/", forge({ alg: "HS256", typ: "JWT", kid: "local" })), "/sign-in");
  assert.equal(await visit("/", `${part({ alg: "none", typ: "JWT" })}.${part(claims)}.`), "/sign-in");
});

test("a session that has ended is refused when it cannot be renewed", async () => {
  assert.equal(await visit("/", tokenFor(OWNER.id, "", -60), { expires_at: Math.floor(Date.now() / 1000) - 60 }), "/sign-in");
});

test("public pages stay open, and a signed-in merchant skips the sign-in page", async () => {
  for (const path of ["/sign-in", "/p/lamp", "/s/shop", "/terms"]) assert.equal(await visit(path), "page", path);
  assert.equal(await visit("/sign-in", tokenFor(OWNER.id)), "/");
});

test("a damaged session goes to sign in, never to an endless wait", async () => {
  assert.equal(await visit("/", "rubbish"), "/sign-in");
});

// Last, because it freezes Supabase for good.
test("when Supabase never answers, the way out comes within 8 seconds and nobody is signed out", async () => {
  const real = globalThis.fetch;
  const ended = { expires_at: Math.floor(Date.now() / 1000) - 60 };
  try {
    globalThis.fetch = (() => new Promise(() => {})) as typeof fetch;
    const from = Date.now();
    assert.equal(await visit("/", tokenFor(OWNER.id, "", -60), ended), "way out");
    assert.ok(Date.now() - from < 8000);
    globalThis.fetch = (() => Promise.reject(new TypeError("fetch failed"))) as typeof fetch;
    assert.equal(await visit("/", tokenFor(OWNER.id, "", -60), ended), "way out");
  } finally { globalThis.fetch = real; }
});
