import { ImageResponse } from "next/og";
import { CRYSTAL } from "@/lib/shapes";

export const alt = "Blockwake: live Ethereum flows and wallet tracking";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        width: "100%",
        height: "100%",
        padding: "0 80px",
        background: "#17151e",
        color: "#f5f3f9",
      }}
    >
      <svg
        width="340"
        height="540"
        viewBox="-102 -162 204 324"
        style={{ position: "absolute", top: 45, right: 50 }}
      >
        {CRYSTAL.faces.map(([points, opacity]) => (
          <polygon key={points} points={points} fill="#7c5ce0" fillOpacity={opacity} />
        ))}
        <path d={CRYSTAL.outline} fill="none" stroke="#b8a2ff" />
      </svg>
      <div style={{ fontSize: 104, letterSpacing: 4 }}>BLOCKWAKE</div>
      <div style={{ marginTop: 12, fontSize: 38, color: "#d6d0e2" }}>
        Live Ethereum flows and wallet tracking
      </div>
    </div>,
    size,
  );
}
