import type { ProductVideoProvider } from "./provider";

/** Server-side only. No vendor is connected, so the API routes answer 501. */
export function getProductVideoProvider(): ProductVideoProvider | undefined {
  return undefined;
}