/**
 * Minimal Supabase client over fetch, for server code only. It reads SUPABASE_SERVICE_ROLE_KEY,
 * so never import it from a client component.
 */
import type { CreditStore, Session } from "./entitlements.ts";

export interface SupabaseConfig {
  url: string;
  anonKey: string;
  serviceKey: string;
}

export function supabaseConfig(env: Record<string, string | undefined> = process.env): SupabaseConfig | null {
  const url = env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/+$/, "");
  const anonKey = env.NEXT_PUBLIC_SUPABASE_ANON_KEY || env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY;
  return url && anonKey && serviceKey ? { url, anonKey, serviceKey } : null;
}

/** Asks Supabase who a token belongs to. A forged, edited or expired token returns null. */
export async function verifyAccessToken(config: SupabaseConfig, token: string): Promise<Session | null> {
  const res = await fetch(`${config.url}/auth/v1/user`, {
    headers: { apikey: config.anonKey, Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (!res.ok) return null;
  const user = (await res.json()) as { id?: string; email?: string };
  return user.id ? { userId: user.id, email: user.email ?? "" } : null;
}

async function rest<T>(config: SupabaseConfig, path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${config.url}/rest/v1/${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: { apikey: config.serviceKey, Authorization: `Bearer ${config.serviceKey}`, "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Database request failed (${res.status})`);
  const text = await res.text();
  return (text ? JSON.parse(text) : null) as T;
}

export function creditStore(config: SupabaseConfig): CreditStore {
  return {
    async spend(userId, amount) {
      return (await rest<boolean>(config, "rpc/spend_credits", { p_user: userId, p_amount: amount })) === true;
    },
    async refund(userId, amount) {
      await rest(config, "rpc/refund_credits", { p_user: userId, p_amount: amount });
    },
    async record(entry) {
      await rest(config, "ai_usage", {
        user_id: entry.userId, feature: entry.feature, provider: entry.provider, status: entry.status,
        credits_charged: entry.creditsCharged, unlimited: entry.unlimited, units: entry.units,
        estimated_cost_usd: entry.estimatedCostUsd, external_id: entry.externalId,
      });
    },
    async usedToday(userId, feature) {
      const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      const rows = await rest<{ status: string }[]>(config, `ai_usage?select=id,status&limit=100&user_id=eq.${encodeURIComponent(userId)}&feature=eq.${feature}&created_at=gte.${encodeURIComponent(since)}`);
      // A page the AI failed to write costs the merchant nothing. Ten failures in a day do stop the calls: the free quota is everyone's.
      if (feature === "landing-writing") { const failed = rows.filter((r) => r.status === "failed").length; return failed >= 10 ? rows.length : rows.length - failed; }
      return rows.length;
    },
  };
}

export async function creditBalance(config: SupabaseConfig, userId: string): Promise<number> {
  const rows = await rest<{ balance: number }[]>(config, `credit_accounts?select=balance&user_id=eq.${encodeURIComponent(userId)}`);
  return rows[0]?.balance ?? 0;
}

export async function ownsJob(config: SupabaseConfig, userId: string, externalId: string): Promise<boolean> {
  const rows = await rest<unknown[]>(
    config,
    `ai_usage?select=id&limit=1&user_id=eq.${encodeURIComponent(userId)}&external_id=eq.${encodeURIComponent(externalId)}`,
  );
  return rows.length > 0;
}

export interface UsageSummaryRow {
  feature: string;
  generations: number;
  failed: number;
  credits_charged: number;
  estimated_cost_usd: number | null;
  uncosted: number;
}

export interface UsageHistoryRow {
  id: string;
  created_at: string;
  user_id: string;
  feature: string;
  provider: string;
  status: string;
  credits_charged: number;
  unlimited: boolean;
  estimated_cost_usd: number | null;
}

export interface OwnerStats {
  users: number;
  products: number;
  ugc_projects: number;
  credits_spent: number;
  credits_granted: number;
}

export interface CreditTransactionRow {
  id: string;
  created_at: string;
  user_id: string;
  amount: number;
  transaction_type: string;
  description: string;
}

export async function usageReport(config: SupabaseConfig) {
  const [stats, transactions, summary, history] = await Promise.all([
    rest<OwnerStats[]>(config, "rpc/owner_stats", {}).then((rows) => rows[0]),
    rest<CreditTransactionRow[]>(config, "credit_transactions?select=*&order=created_at.desc&limit=50"),
    rest<UsageSummaryRow[]>(config, "rpc/ai_usage_summary", {}),
    rest<UsageHistoryRow[]>(
      config,
      "ai_usage?select=id,created_at,user_id,feature,provider,status,credits_charged,unlimited,estimated_cost_usd&order=created_at.desc&limit=50",
    ),
  ]);
  return { stats, transactions, summary, history };
}
