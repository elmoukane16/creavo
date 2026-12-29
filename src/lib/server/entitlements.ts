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
  "landing-page": { credits: 5, perSecond: false },
  "ugc-script": { credits: 2, perSecond: false },
  "ugc-video": { credits: 4, perSecond: true },
  "product-video": { credits: 4, perSecond: true },
} as const;

export type AiFeature = keyof typeof FEATURE_PRICES;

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
}

export type AiOutcome<T> =
  | { ok: true; value: T; unlimited: boolean; charged: number }
  | { ok: false; status: 400 | 401 | 402 | 502; error: string; message: string };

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

  if (!unlimited && !(await store.spend(session.userId, charged))) {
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
  } catch {
    if (!unlimited) await store.refund(session.userId, charged);
    await record({ status: "failed", creditsCharged: 0, estimatedCostUsd: null, externalId: null });
    return { ok: false, status: 502, error: "provider_error", message: "The AI provider could not complete this request." };
  }

  const info = describe?.(value) ?? {};
  await record({ status: "succeeded", creditsCharged: charged, estimatedCostUsd: info.costUsd ?? estimate, externalId: info.externalId ?? null });
  return { ok: true, value, unlimited, charged };
}
