/** Reads the signed-in user from httpOnly cookies. Route handlers only. */
import { cookies } from "next/headers";
import type { Session } from "./entitlements.ts";
import { requestTokens, verifyAccessToken, type SupabaseConfig, type Tokens } from "./supabase.ts";

const ACCESS = "storavid_access";
const REFRESH = "storavid_refresh";
const base = { httpOnly: true, sameSite: "lax", path: "/", secure: process.env.NODE_ENV === "production" } as const;

export async function saveTokens(tokens: Tokens) {
  const jar = await cookies();
  jar.set(ACCESS, tokens.accessToken, { ...base, maxAge: tokens.expiresIn });
  jar.set(REFRESH, tokens.refreshToken, { ...base, maxAge: 60 * 60 * 24 * 30 });
}

export async function clearTokens() {
  const jar = await cookies();
  jar.delete(ACCESS);
  jar.delete(REFRESH);
}

export async function getSession(config: SupabaseConfig): Promise<Session | null> {
  const jar = await cookies();
  const access = jar.get(ACCESS)?.value;
  if (access) {
    const session = await verifyAccessToken(config, access);
    if (session) return session;
  }
  const refresh = jar.get(REFRESH)?.value;
  if (!refresh) return null;
  const tokens = await requestTokens(config, { refresh_token: refresh });
  if (!tokens) return null;
  await saveTokens(tokens);
  return verifyAccessToken(config, tokens.accessToken);
}
