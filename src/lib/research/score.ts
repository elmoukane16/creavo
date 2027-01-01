import type { Costs, Ratings, RatedCriterion, Source, SourceKind } from "./types.ts";

export type CriterionId = RatedCriterion | "profit";
export interface Criterion {
  id: CriterionId; label: string; /** Points out of 100. */ weight: number; question: string;
  low: string; high: string;
  /** A claim about the market counts only with a saved source of this kind. */
  needs?: SourceKind;
}

export const CRITERIA: Criterion[] = [
  { id: "demand", label: "Demand", weight: 20, needs: "demand", question: "Do people in this country already look for it or buy it?", low: "No sign of it", high: "Strong signs" },
  { id: "profit", label: "Profit", weight: 25, question: "Worked out from your costs", low: "Loses money", high: "40% or more" },
  { id: "problem", label: "Problem solved", weight: 20, question: "Does it solve a real, frequent problem?", low: "Nice to have", high: "Urgent problem" },
  { id: "competition", label: "Room to compete", weight: 15, needs: "competition", question: "How much room is left next to other sellers?", low: "Crowded", high: "Wide open" },
  { id: "delivery", label: "Easy to deliver", weight: 10, question: "Small, light and hard to break?", low: "Bulky or fragile", high: "Small and solid" },
  { id: "video", label: "Easy to show", weight: 10, question: "Can a short video show the result?", low: "Hard to show", high: "Clear in seconds" },
];

export interface Profit {
  /** Kept from 100 orders placed, after refused deliveries and ads. */
  per100: number;
  perDelivered: number;
  /** Share of the money collected that is kept. */
  margin: number;
}

/** Null until every cost is filled in: a missing cost is never counted as zero. */
export function profitOf(c: Costs): Profit | null {
  const { price, unitCost, deliveryCost, failedCost, adCost, deliveryRate: delivered } = c;
  if (price === null || unitCost === null || deliveryCost === null || failedCost === null || adCost === null || delivered === null) return null;
  if (!(price > 0) || !(delivered > 0)) return null;
  const per100 = delivered * (price - unitCost - deliveryCost) - (100 - delivered) * failedCost - 100 * adCost;
  return { per100, perDelivered: per100 / delivered, margin: per100 / (delivered * price) };
}

/** 40% or more is 5, then one point less for every 10%. Any loss is 0. */
export function profitRating(margin: number) {
  if (margin <= 0) return 0;
  return Math.min(5, Math.floor(margin * 10 + 1e-9) + 1);
}

export interface ScoreLine extends Criterion { rating: number | null; points: number; state: "counted" | "missing" | "needs-source" }
export interface Score {
  lines: ScoreLine[];
  /** Points earned. */ points: number;
  /** The most the counted criteria could give. 100 once everything counts. */ possible: number;
  complete: boolean;
}

export function scoreOf(r: Costs & { ratings: Ratings }, sources: Pick<Source, "kind">[]): Score {
  const profit = profitOf(r);
  const lines = CRITERIA.map((c): ScoreLine => {
    const given = c.id === "profit" ? (profit ? profitRating(profit.margin) : null) : r.ratings[c.id] ?? null;
    if (given === null) return { ...c, rating: null, points: 0, state: "missing" };
    if (c.needs && !sources.some((s) => s.kind === c.needs)) return { ...c, rating: given, points: 0, state: "needs-source" };
    return { ...c, rating: given, points: (c.weight * given) / 5, state: "counted" };
  });
  const counted = lines.filter((l) => l.state === "counted");
  return {
    lines, complete: counted.length === lines.length,
    points: Math.round(counted.reduce((sum, l) => sum + l.points, 0)),
    possible: counted.reduce((sum, l) => sum + l.weight, 0),
  };
}

/** A recommendation only once every criterion counts. A product that loses money is never recommended. */
export function verdictOf(score: Score): { label: string; tone: "success" | "neutral" | "accent" } | null {
  if (!score.complete) return null;
  if (score.lines.find((l) => l.id === "profit")!.rating === 0) return { label: "Loses money at these costs", tone: "accent" };
  if (score.points >= 70) return { label: "Worth testing", tone: "success" };
  if (score.points >= 50) return { label: "Look closer", tone: "neutral" };
  return { label: "Weak choice", tone: "accent" };
}
