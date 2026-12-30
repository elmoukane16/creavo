import type { Order } from "../commerce/types";

export const RANGES = [7, 30, 90] as const;
export type Range = (typeof RANGES)[number];

/** Whole days, both ends included, as yyyy-mm-dd like Order.orderedOn. */
export interface Bucket { from: string; to: string; value: number }

const DAY = 86_400_000;

/** Moves a yyyy-mm-dd date by whole days, untouched by time zones and clock changes. */
export const shiftDay = (day: string, by: number) => new Date(Date.parse(`${day}T00:00:00Z`) + by * DAY).toISOString().slice(0, 10);

/** Orders placed in the last `days` days up to `today`; `back` = 1 is the period just before that. */
export function ordersInPeriod(orders: Order[], days: number, today: string, back = 0) {
  const to = shiftDay(today, -days * back);
  const from = shiftDay(to, 1 - days);
  return orders.filter((o) => o.orderedOn >= from && o.orderedOn <= to);
}

/** One bar per day, or per week for 90 days, where daily bars would be too thin to read. */
export function series(orders: Order[], days: Range, today: string, value: (o: Order) => number): Bucket[] {
  const step = days === 90 ? 7 : 1;
  const first = shiftDay(today, 1 - days);
  const buckets: Bucket[] = [];
  for (let to = today; to >= first; to = shiftDay(to, -step)) {
    const start = shiftDay(to, 1 - step);
    buckets.unshift({ from: start < first ? first : start, to, value: 0 });
  }
  for (const o of orders) {
    const bucket = buckets.find((b) => o.orderedOn >= b.from && o.orderedOn <= b.to);
    if (bucket) bucket.value += value(o);
  }
  return buckets;
}

/** The top of the axis: a round number that also halves to a whole one. */
export function axisMax(values: number[]) {
  const max = Math.max(4, ...values);
  const power = 10 ** Math.floor(Math.log10(max));
  return [1, 2, 4, 6, 8, 10].map((n) => n * power).find((n) => n >= max && n % 2 === 0) ?? max;
}
