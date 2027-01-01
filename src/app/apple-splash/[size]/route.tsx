import { ImageResponse } from "next/og";
import { MARK } from "@/lib/app-icon";
import { SCREENS } from "@/lib/home-screen";

export const dynamic = "force-static";
export const dynamicParams = false;
export const generateStaticParams = () => [...new Set(SCREENS.map(([w, h, d]) => `${w * d}x${h * d}`))].map((size) => ({ size }));

/** The logo on the night background, drawn once per screen size when the app is built. */
export async function GET(_request: Request, { params }: { params: Promise<{ size: string }> }) {
  const [width, height] = (await params).size.split("x").map(Number);
  const tile = Math.round(Math.min(width, height) * 0.2);
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: MARK.night }}>
        <div style={{ width: tile, height: tile, borderRadius: tile / 4, display: "flex", alignItems: "center", justifyContent: "center", backgroundImage: MARK.tile, color: MARK.ink, fontSize: tile * 0.5, fontWeight: 700 }}>S.</div>
      </div>
    ),
    { width, height },
  );
}
