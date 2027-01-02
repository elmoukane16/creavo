/**
 * Server-side credit rules. No framework imports, so it can be tested directly.
 * Every route that calls an AI provider must go through `runAiFeature`.
 */
export interface Session {
  userId: string;
  email: string;
}

/** Credits per use. Video features are priced per second. The browser never supplies a price. */
export const FEATURE_PRICES = {
  "image": { credits: 6, perSecond: false },
  "copy": { credits: 2, perSecond: false },
  "product-description": { credits: 2, perSecond: false },
  "product-analysis": { credits: 0, perSecond: false }, // runs on a free tier; limited per day instead
  "landing-writing": { credits: 0, perSecond: false }, // one call for a whole page, on a free tier
  "landing-page": { credits: 5, perSecond: false },
  "ugc-script": { credits: 2, perSecond: false },
  "ugc-video": { credits: 4, perSecond: true },
  "product-video": { credits: 4, perSecond: true },
} as const;

export type AiFeature = keyof typeof FEATURE_PRICES;

/** Uses per account in 24 hours, for features that cost no credits but share one free quota. The owner is exempt. */
export const DAILY_LIMITS: Partial<Record<AiFeature, number>> = { "product-analysis": 15, "landing-writing": 8 };

/** Thrown by a provider that knows why it failed, so the merchant gets that reason instead of a general one. */
export class ProviderProblem extends Error {
  readonly status: 422 | 429 | 502 | 503;
  readonly code: string;
  constructor(status: 422 | 429 | 502 | 503, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const MAX_SECONDS = 180;

export function billableUnits(feature: AiFeature, seconds?: unknown): number | null {
  if (!FEATURE_PRICES[feature].perSecond) return 1;
  return typeof seconds === "number" && Number.isInteger(seconds) && seconds >= 1 && seconds <= MAX_SECONDS ? seconds : null;
}

/** The only source of unlimited credits: an exact match with the server's OWNER_USER_ID. Roles and metadata are ignored. */
export function isOwner(userId: string | null | undefined, ownerId: string | null | undefined): boolean {
  const owner = ownerId?.trim();
  return Boolean(owner) && userId === owner;
}

export interface UsageEntry {
  userId: string;
  feature: AiFeature;
  provider: string;
  status: "succeeded" | "failed";
  creditsCharged: number;
  unlimited: boolean;
  units: number;
  estimatedCostUsd: number | null;
  externalId: string | null;
}

export interface CreditStore {
  /** Atomically deducts `amount`. Returns false, changing nothing, when the balance is too low. */
  spend(userId: string, amount: number): Promise<boolean>;
  refund(userId: string, amount: number): Promise<void>;
  record(entry: UsageEntry): Promise<void>;
  /** How often this account used a feature in the last 24 hours, failed attempts included. */
  usedToday(userId: string, feature: AiFeature): Promise<number>;
}

export type AiOutcome<T> =
  | { ok: true; value: T; unlimited: boolean; charged: number }
  | { ok: false; status: 400 | 401 | 402 | 422 | 429 | 502 | 503; error: string; message: string };

export async function runAiFeature<T>(options: {
  session: Session | null;
  ownerId: string | undefined;
  feature: AiFeature;
  seconds?: unknown;
  /** A provider's own credit price per unit, which replaces the default. */
  unitCredits?: number;
  provider: string;
  run: () => Promise<T>;
  store: CreditStore;
  /** Reads what the provider says about the finished call, for usage and cost tracking. */
  describe?: (value: T) => { externalId?: string; costUsd?: number; units?: number };
  /** Optional estimate in USD per unit, used when the provider reports no cost. */
  unitCostUsd?: number;
}): Promise<AiOutcome<T>> {
  const { session, ownerId, feature, provider, run, store, describe, unitCostUsd } = options;
  if (!session) return { ok: false, status: 401, error: "sign_in_required", message: "Sign in to use AI tools." };

  const units = billableUnits(feature, options.seconds);
  if (units === null) return { ok: false, status: 400, error: "invalid_request", message: "Choose a valid video length." };

  const unlimited = isOwner(session.userId, ownerId);
  const charged = unlimited ? 0 : Math.ceil((options.unitCredits ?? FEATURE_PRICES[feature].credits) * units);

  const limit = DAILY_LIMITS[feature];
  if (!unlimited && limit !== undefined && (await store.usedToday(session.userId, feature)) >= limit) {
    return { ok: false, status: 429, error: "daily_limit", message: feature === "landing-writing" ? `You have used your ${limit} AI pages for today.` : `You have used all ${limit} free AI analyses for today. You can fill in the details by hand.` };
  }

  if (!unlimited && charged > 0 && !(await store.spend(session.userId, charged))) {
    return { ok: false, status: 402, error: "insufficient_credits", message: "You don't have enough credits for this." };
  }

  const record = async (entry: Pick<UsageEntry, "status" | "creditsCharged" | "estimatedCostUsd" | "externalId">) => {
    try {
      await store.record({ userId: session.userId, feature, provider, unlimited, units, ...entry });
    } catch (err) {
      // The provider has already run, so the user still gets the result. Surface the gap in server logs.
      console.error("Could not record AI usage", { feature, provider, error: err instanceof Error ? err.message : err });
    }
  };
  const estimate = unitCostUsd === undefined ? null : unitCostUsd * units;

  let value: T;
  try {
    value = await run();
  } catch (err) {
    if (!unlimited && charged > 0) await store.refund(session.userId, charged);
    await record({ status: "failed", creditsCharged: 0, estimatedCostUsd: null, externalId: null });
    if (err instanceof ProviderProblem) return { ok: false, status: err.status, error: err.code, message: err.message };
    return { ok: false, status: 502, error: "provider_error", message: "The AI provider could not complete this request." };
  }

  const info = describe?.(value) ?? {};
  await record({ status: "succeeded", creditsCharged: charged, estimatedCostUsd: info.costUsd ?? estimate, externalId: info.externalId ?? null });
  return { ok: true, value, unlimited, charged };
}
