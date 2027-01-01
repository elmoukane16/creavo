import { ImageResponse } from "next/og";
import { MARK } from "@/lib/app-icon";

export const alt = "STORAVID — Create. Market. Sell.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Social sharing card: wordmark and tagline on the dark brand background. */
export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", background: "#141b2d", backgroundImage: "radial-gradient(circle at 10% 110%, #3a4a73 0%, #141b2d 60%)", color: "#f4f1ea" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 36 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 132, height: 132, borderRadius: 30, backgroundImage: MARK.tile, color: MARK.ink, fontSize: 72, fontWeight: 700 }}>
            S.
          </div>
          <div style={{ display: "flex", fontSize: 96, fontWeight: 700, letterSpacing: 14 }}>STORAVID</div>
        </div>
        <div style={{ display: "flex", marginTop: 48, fontSize: 38, color: "#b9c1d6" }}>Create. Market. Sell.</div>
      </div>
    ),
    size,
  );
}