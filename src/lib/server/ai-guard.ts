import { NextResponse } from "next/server";
import { runAiFeature, type AiFeature } from "./entitlements.ts";
import { getSession } from "./session.ts";
import { creditStore, ownsJob, supabaseConfig } from "./supabase.ts";

/** A connected provider is never run without accounts and credit checks in place. */
const notReady = () =>
  NextResponse.json({ error: "auth_not_configured", message: "Accounts are not set up, so AI tools are disabled." }, { status: 503 });

const unavailable = () =>
  NextResponse.json({ error: "service_unavailable", message: "Could not check your account. Please try again." }, { status: 503 });

/** Optional owner-maintained estimates, e.g. {"image":0.04,"product-video":0.1} (USD per image or per second). */
function unitCostUsd(feature: AiFeature): number | undefined {
  try {
    const value = (JSON.parse(process.env.AI_ESTIMATED_COST_USD ?? "{}") as Record<string, unknown>)[feature];
    return typeof value === "number" && value >= 0 ? value : undefined;
  } catch {
    return undefined;
  }
}

export async function guardedAi<T>(options: {
  feature: AiFeature;
  seconds?: unknown;
  unitCredits?: number;
  provider: string;
  run: () => Promise<T>;
  describe?: (value: T) => { externalId?: string; costUsd?: number };
  respond: (value: T, charged: number) => unknown;
}) {
  const config = supabaseConfig();
  if (!config) return notReady();
  try {
    const outcome = await runAiFeature({
      ...options,
      session: await getSession(config),
      ownerId: process.env.OWNER_USER_ID,
      store: creditStore(config),
      unitCostUsd: unitCostUsd(options.feature),
    });
    if (!outcome.ok) return NextResponse.json({ error: outcome.error, message: outcome.message }, { status: outcome.status });
    return NextResponse.json(options.respond(outcome.value, outcome.charged));
  } catch {
    // Fail closed: if the credit check cannot run, neither does the provider.
    return unavailable();
  }
}

/** Job status is readable only by the signed-in user who created the job. */
export async function guardedJob(externalId: string, read: () => Promise<unknown>) {
  const config = supabaseConfig();
  if (!config) return notReady();
  try {
    const session = await getSession(config);
    if (!session) return NextResponse.json({ error: "sign_in_required", message: "Sign in to use AI tools." }, { status: 401 });
    if (!(await ownsJob(config, session.userId, externalId))) return NextResponse.json({ error: "not_found" }, { status: 404 });
  } catch {
    return unavailable();
  }
  try {
    return NextResponse.json(await read());
  } catch {
    return NextResponse.json({ error: "provider_error" }, { status: 502 });
  }
}
