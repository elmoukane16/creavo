/** The CREATIVO mark (black tile, white "C", orange dot) used for browser and home-screen icons. */
export function AppIcon({ size }: { size: number }) {
  return (
    <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#171717", color: "#ffffff", fontSize: size * 0.54, fontWeight: 700 }}>
      C<span style={{ color: "#F07842" }}>.</span>
    </div>
  );
}