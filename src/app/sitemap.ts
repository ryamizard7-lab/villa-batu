import type { MetadataRoute } from "next";
import { siteConfig } from "@/config/site";
import { listVillas } from "@/lib/villas";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const villas = await listVillas().catch(() => []);
  const base = siteConfig.url;
  const statics = ["", "/villa", "/cara-kerja", "/untuk-owner", "/faq", "/bantuan", "/tentang", "/syarat", "/privasi"];
  return [
    ...statics.map((p) => ({ url: `${base}${p}`, changeFrequency: "weekly" as const, priority: p === "" ? 1 : 0.6 })),
    ...villas.map((v) => ({
      url: `${base}/villa/${v.slug}`,
      lastModified: v.calendar_confirmed_at ?? undefined,
      changeFrequency: "daily" as const,
      priority: 0.8,
    })),
  ];
}
