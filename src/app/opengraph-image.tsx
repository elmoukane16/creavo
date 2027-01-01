import { ImageResponse } from "next/og";

export const alt = "STORAVID — Create. Market. Sell.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Social sharing card: wordmark and tagline on the dark brand background. */
export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", background: "#161316", backgroundImage: "radial-gradient(circle at 10% 110%, #8a4222 0%, #161316 60%)", color: "#ffffff" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 36 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 132, height: 132, borderRadius: 30, background: "#ffffff", color: "#161316", fontSize: 72, fontWeight: 700 }}>
            S<span style={{ color: "#FF6D29" }}>.</span>
          </div>
          <div style={{ display: "flex", fontSize: 96, fontWeight: 700, letterSpacing: 14 }}>STORAVID</div>
        </div>
        <div style={{ display: "flex", marginTop: 48, fontSize: 38, color: "#bababa" }}>Create. Market. Sell.</div>
      </div>
    ),
    size,
  );
}