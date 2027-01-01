/** The mark's colours for images, which cannot read the design tokens: keep them equal to --logo-tile and --logo-ink. */
export const MARK = { tile: "linear-gradient(135deg, #ddbb7c, #c89f5b 55%, #b68a48)", ink: "#141b2d", night: "#0f1524" };

/** The STORAVID mark (gold tile, night-blue "S.") used for browser and home-screen icons. */
export function AppIcon({ size }: { size: number }) {
  return (
    <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", backgroundImage: MARK.tile, color: MARK.ink, fontSize: size * 0.54, fontWeight: 700 }}>
      S.
    </div>
  );
}