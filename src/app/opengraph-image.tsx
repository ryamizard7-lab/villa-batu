import { ImageResponse } from "next/og";
import { siteConfig } from "@/config/site";

export const alt = `${siteConfig.name}: ${siteConfig.tagline}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", padding: 90, background: "linear-gradient(135deg, #11442f, #168151)", color: "#fff" }}>
        <div style={{ fontSize: 88, fontWeight: 700 }}>{siteConfig.name}</div>
        <div style={{ fontSize: 44, marginTop: 20 }}>{siteConfig.tagline}</div>
        <div style={{ fontSize: 30, marginTop: 60, color: "#b0e9c7" }}>Tanpa komisi · Chat langsung lewat WhatsApp</div>
      </div>
    ),
    size,
  );
}
