export type Stage = "idea" | "researching" | "chosen" | "rejected";
export type SourceKind = "demand" | "competition" | "problem" | "supplier" | "price";
/** The criteria a merchant rates from 1 to 5. Profit is not here: it is worked out from the costs. */
export type RatedCriterion = "problem" | "demand" | "competition" | "delivery" | "video";
export type Ratings = Partial<Record<RatedCriterion, number>>;

export interface Costs {
  price: number | null;
  /** One item, delivered to the country. */
  unitCost: number | null;
  deliveryCost: number | null;
  /** Lost when a buyer refuses or cannot be reached. */
  failedCost: number | null;
  /** Ads, per order placed (not per order delivered). */
  adCost: number | null;
  /** Out of 100 orders placed, how many are delivered and paid. */
  deliveryRate: number | null;
}

export interface ResearchInput extends Costs {
  name: string;
  targetCountry: string;
  category: string;
  stage: Stage;
  problem: string;
  solution: string;
  audience: string;
  painPoints: string[];
  currency: string;
  ratings: Ratings;
}
export interface Research extends ResearchInput { id: string; productId: string | null; createdAt: string; updatedAt: string }

export interface SourceInput { kind: SourceKind; finding: string; url: string; seenOn: string }
export interface Source extends SourceInput { id: string; researchId: string; createdAt: string }

export const STAGES: { id: Stage; label: string }[] = [
  { id: "idea", label: "Idea" }, { id: "researching", label: "Researching" }, { id: "chosen", label: "Chosen" }, { id: "rejected", label: "Rejected" },
];
export const SOURCE_KINDS: { id: SourceKind; label: string }[] = [
  { id: "demand", label: "Demand" }, { id: "competition", label: "Competition" }, { id: "problem", label: "Customer problem" },
  { id: "supplier", label: "Supplier" }, { id: "price", label: "Local price" },
];
