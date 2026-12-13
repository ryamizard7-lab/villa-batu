// Satu tempat untuk identitas situs. Domain/nama final belum diputuskan,
// jadi ubah di sini (atau lewat env) tanpa mencari di seluruh kode.
export const siteConfig = {
  name: process.env.NEXT_PUBLIC_SITE_NAME ?? "infovillabatu",
  tagline: "Villa Kota Batu, langsung dari owner",
  description:
    "Cari villa di Kota Batu dengan harga langsung dari owner, tanpa komisi. Owner terverifikasi, chat langsung lewat WhatsApp.",
  url: process.env.NEXT_PUBLIC_SITE_URL ??
    (process.env.NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000"),
  adminWhatsapp: process.env.NEXT_PUBLIC_ADMIN_WA ?? "6285337835421",
  contactEmail: "villabatu00@gmail.com",
  timezone: "Asia/Jakarta",
  areas: [
    { value: "batu", label: "Kec. Batu" },
    { value: "bumiaji", label: "Kec. Bumiaji" },
    { value: "junrejo", label: "Kec. Junrejo" },
  ],
} as const;

export type AreaValue = (typeof siteConfig.areas)[number]["value"];
