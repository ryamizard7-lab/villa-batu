import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

const mark = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="2 10 60 50"><polyline points="6,40 20,25 28,32 40,15 58,40" fill="none" stroke="#fff" stroke-width="5.5" stroke-linejoin="round" stroke-linecap="round"/><rect x="36.5" y="26" width="7" height="7" rx="1.5" fill="#f2b544"/><path d="M10 48h30M22 56h32" stroke="#bfe6d1" stroke-width="3.5" stroke-linecap="round"/></svg>`;

/** Ikon aplikasi (layar utama iPhone): kotak hijau dengan tanda logo putih. */
export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#1a7f4f" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`data:image/svg+xml;utf8,${encodeURIComponent(mark)}`} width={132} height={110} alt="" />
      </div>
    ),
    size,
  );
}
