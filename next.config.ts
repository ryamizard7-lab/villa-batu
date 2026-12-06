import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Cache Components sengaja belum dinyalakan: halaman memakai ISR klasik
  // (export const revalidate) supaya perilaku cache mudah ditebak selama beta.
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  images: {
    qualities: [70, 80],
    formats: ["image/webp"],
    remotePatterns: [
      { protocol: "https", hostname: "*.supabase.co", pathname: "/storage/v1/object/public/**" },
      // foto contoh selama pengembangan
      { protocol: "https", hostname: "picsum.photos" },
      { protocol: "https", hostname: "fastly.picsum.photos" },
    ],
  },
};

export default nextConfig;
