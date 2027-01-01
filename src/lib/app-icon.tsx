import { MARK } from "./mark";

/** The STORAVID mark (gold tile, night-blue "S.") used for browser and home-screen icons. */
export function AppIcon({ size }: { size: number }) {
  return (
    <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", backgroundImage: MARK.tile, color: MARK.ink, fontSize: size * 0.54, fontWeight: 700 }}>
      S.
    </div>
  );
}