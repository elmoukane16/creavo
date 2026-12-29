/**
 * Runs the real credit rules and the real Supabase client against a local stand-in for Supabase.
 * The SQL functions themselves are imitated here, not executed.
 */
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { createServer } from "node:http";
import { after, before, beforeEach, describe, test } from "node:test";
import { join } from "node:path";
import { FEATURE_PRICES, runAiFeature, type AiFeature, type Session } from "../src/lib/server/entitlements.ts";
import { creditBalance, creditStore, supabaseConfig, verifyAccessToken, type SupabaseConfig } from "../src/lib/server/supabase.ts";

const OWNER = "00000000-0000-4000-8000-000000000001";
const users: Record<string, { id: string; email: string; app_metadata: object; user_metadata: object }> = {
  "owner-token": { id: OWNER, email: "owner@test.local", app_metadata: {}, user_metadata: {} },
  "admin-token": { id: "admin-1", email: "admin@test.local", app_metadata: { role: "admin" }, user_metadata: { unlimited: true, isOwner: true } },
  "paid-token": { id: "paid-1", email: "paid@test.local", app_metadata: {}, user_metadata: {} },
  "broke-token": { id: "broke-1", email: "broke@test.local", app_metadata: {}, user_metadata: {} },
};
let balances: Record<string, number>;
let usage: Record<string, unknown>[];

const server = createServer(async (req, res) => {
  let raw = "";
  for await (const chunk of req) raw += chunk;
  const body = raw ? JSON.parse(raw) : null;
  const url = new URL(req.url ?? "/", "http://localhost");
  const send = (status: number, value: unknown) => res.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(value));

  if (url.pathname === "/auth/v1/user") {
    const user = users[(req.headers.authorization ?? "").replace("Bearer ", "")];
    return user ? send(200, user) : send(401, {});
  }
  if (req.headers.apikey !== "service-key") return send(403, {});
  if (url.pathname === "/rest/v1/rpc/spend_credits") {
    const ok = (balances[body.p_user] ?? 0) >= body.p_amount && body.p_amount > 0;
    if (ok) balances[body.p_user] -= body.p_amount;
    return send(200, ok);
  }
  if (url.pathname === "/rest/v1/rpc/refund_credits") {
    balances[body.p_user] += body.p_amount;
    return send(200, null);
  }
  if (url.pathname === "/rest/v1/ai_usage") {
    usage.push(body);
    return res.writeHead(201).end();
  }
  if (url.pathname === "/rest/v1/credit_accounts") {
    const id = (url.searchParams.get("user_id") ?? "").replace("eq.", "");
    return send(200, id in balances ? [{ balance: balances[id] }] : []);
  }
  return send(404, {});
});

let config: SupabaseConfig;

before(async () => {
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as { port: number };
  config = supabaseConfig({
    NEXT_PUBLIC_SUPABASE_URL: `http://127.0.0.1:${port}`,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon-key",
    SUPABASE_SERVICE_ROLE_KEY: "service-key",
  })!;
});
after(() => server.close());
beforeEach(() => {
  balances = { [OWNER]: 0, "admin-1": 0, "paid-1": 100, "broke-1": 0 };
  usage = [];
});

let providerCalls = 0;
async function use(token: string | null, feature: AiFeature, extra: { seconds?: number; ownerId?: string; fail?: boolean } = {}) {
  const session: Session | null = token ? await verifyAccessToken(config, token) : null;
  providerCalls = 0;
  return runAiFeature({
    session,
    ownerId: "ownerId" in extra ? extra.ownerId : OWNER,
    feature,
    seconds: FEATURE_PRICES[feature].perSecond ? (extra.seconds ?? 10) : undefined,
    provider: "fake",
    store: creditStore(config),
    run: async () => {
      providerCalls++;
      if (extra.fail) throw new Error("provider down");
      return "result";
    },
  });
}

describe("owner", () => {
  for (const feature of Object.keys(FEATURE_PRICES) as AiFeature[]) {
    test(`can use ${feature} with a zero balance and nothing is deducted`, async () => {
      const outcome = await use("owner-token", feature);
      assert.equal(outcome.ok, true);
      assert.equal(providerCalls, 1);
      assert.equal(balances[OWNER], 0);
      assert.equal(usage.length, 1);
      assert.equal(usage[0].unlimited, true);
      assert.equal(usage[0].credits_charged, 0);
    });
  }
  test("keeps a positive stored balance untouched", async () => {
    balances[OWNER] = 50;
    await use("owner-token", "image");
    assert.equal(balances[OWNER], 50);
  });
  test("provider errors are still reported and logged", async () => {
    const outcome = await use("owner-token", "image", { fail: true });
    assert.equal(outcome.ok, false);
    assert.equal(usage[0].status, "failed");
  });
});

describe("everyone else", () => {
  test("a user with zero credits is blocked before the provider runs", async () => {
    const outcome = await use("broke-token", "image");
    assert.equal(!outcome.ok && outcome.status, 402);
    assert.equal(providerCalls, 0);
  });
  test("a paid user is charged the normal price", async () => {
    await use("paid-token", "image");
    assert.equal(balances["paid-1"], 94);
    await use("paid-token", "product-video", { seconds: 10 });
    assert.equal(balances["paid-1"], 54);
  });
  test("a failed generation is refunded", async () => {
    await use("paid-token", "image", { fail: true });
    assert.equal(balances["paid-1"], 100);
  });
  test("simultaneous requests cannot overspend", async () => {
    balances["paid-1"] = 6;
    const results = await Promise.all([use("paid-token", "image"), use("paid-token", "image")]);
    assert.equal(results.filter((r) => r.ok).length, 1);
    assert.equal(balances["paid-1"], 0);
  });
  test("an admin role and editable metadata grant nothing", async () => {
    const outcome = await use("admin-token", "image");
    assert.equal(!outcome.ok && outcome.status, 402);
    assert.equal(providerCalls, 0);
  });
  test("signed-out and forged tokens get 401", async () => {
    for (const token of [null, "forged-token"]) {
      const outcome = await use(token, "image");
      assert.equal(!outcome.ok && outcome.status, 401);
      assert.equal(providerCalls, 0);
    }
  });
  test("nobody is unlimited when OWNER_USER_ID is unset or blank", async () => {
    for (const ownerId of [undefined, "", "  "]) {
      const outcome = await use("owner-token", "image", { ownerId });
      assert.equal(!outcome.ok && outcome.status, 402);
    }
  });
  test("a video length cannot be faked to lower the price", async () => {
    for (const seconds of [0, -5, 1.5, 100000, NaN]) {
      const outcome = await use("paid-token", "ugc-video", { seconds });
      assert.equal(!outcome.ok && outcome.status, 400);
    }
    assert.equal(balances["paid-1"], 100);
  });
  test("a provider's own price replaces the default", async () => {
    const session = await verifyAccessToken(config, "paid-token");
    await runAiFeature({ session, ownerId: OWNER, feature: "ugc-video", seconds: 10, unitCredits: 2.5, provider: "fake", store: creditStore(config), run: async () => "ok" });
    assert.equal(balances["paid-1"], 75);
  });
  test("balances are read per user", async () => {
    assert.equal(await creditBalance(config, "paid-1"), 100);
    assert.equal(await creditBalance(config, "nobody"), 0);
  });
});

test("every API route that reaches an AI provider goes through the guard", () => {
  const walk = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]));
  const generating = walk("src/app/api").filter((file) => /\.(generate|createJob|getJob)\(/.test(readFileSync(file, "utf8")));
  assert.equal(generating.length, 6);
  for (const file of generating) assert.match(readFileSync(file, "utf8"), /guarded(Ai|Job)\(/, file);
});
