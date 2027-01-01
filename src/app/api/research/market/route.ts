import { NextResponse } from "next/server";
import { INDICATORS, MARKETS, readFact } from "@/lib/research/markets";
import { getSession } from "@/lib/server/session";

/** Country facts from the World Bank's open data: free, no key, and each one linked to its page. Kept for a day. */
export async function GET(req: Request) {
  if (!(await getSession())) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });
  const country = new URL(req.url).searchParams.get("country") ?? "";
  if (!Object.hasOwn(MARKETS, country)) return NextResponse.json({ error: "No data for this country." }, { status: 400 });
  const { iso3 } = MARKETS[country];
  const facts = await Promise.all(INDICATORS.map(async ({ id }) => {
    try {
      const res = await fetch(`https://api.worldbank.org/v2/country/${iso3}/indicator/${id}?format=json&mrnev=1`, { next: { revalidate: 86_400 }, signal: AbortSignal.timeout(9000) });
      return res.ok ? readFact(id, iso3, await res.json()) : null;
    } catch { return null; }
  }));
  const found = facts.filter((f) => f !== null);
  if (!found.length) return NextResponse.json({ error: "The World Bank data could not be reached. Try again later." }, { status: 502 });
  return NextResponse.json({ facts: found });
}
