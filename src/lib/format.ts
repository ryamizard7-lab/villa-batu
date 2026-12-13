import { siteConfig } from "@/config/site";
import type { Area } from "./types";

export function cn(...classes: (string | false | null | undefined)[]) {
  return classes.filter(Boolean).join(" ");
}

export function rupiah(n: number | null | undefined) {
  if (n == null) return "-";
  return "Rp" + new Intl.NumberFormat("id-ID").format(Math.round(n));
}

/** Rp1,5 jt / Rp250 rb — ringkas untuk kartu */
export function rupiahShort(n: number | null | undefined) {
  if (n == null) return "-";
  if (n >= 1_000_000) return `Rp${(n / 1_000_000).toLocaleString("id-ID", { maximumFractionDigits: 1 })} jt`;
  if (n >= 1_000) return `Rp${Math.round(n / 1_000)} rb`;
  return rupiah(n);
}

export function areaLabel(a: Area | string) {
  return siteConfig.areas.find((x) => x.value === a)?.label ?? a;
}

export function photoUrl(path: string | null | undefined) {
  if (!path) return "/placeholder-villa.svg";
  if (path.startsWith("http")) return path;
  return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/villa-photos/${path}`;
}

/** Tanggal hari ini di Asia/Jakarta, format YYYY-MM-DD */
export function todayWIB() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
}

/** Benar-benar tanggal YYYY-MM-DD (menolak "2026-99-99" dari alamat yang diketik sendiri). */
export function isDate(v: string | null | undefined): v is string {
  if (!v || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const t = Date.parse(v + "T00:00:00Z");
  return !Number.isNaN(t) && new Date(t).toISOString().startsWith(v);
}

export function addDays(iso: string, n: number) {
  const d = new Date(iso + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function daysBetween(a: string, b: string) {
  return Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 86_400_000);
}

export function formatDateID(iso: string, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" }) {
  return new Date(iso + "T00:00:00Z").toLocaleDateString("id-ID", { ...opts, timeZone: "UTC" });
}

export function daysAgo(ts: string | null) {
  if (!ts) return null;
  return Math.max(0, Math.floor((Date.now() - Date.parse(ts)) / 86_400_000));
}

/** Harga utama di kartu. Saat orang mencari sewa per jam, villa dua cara sewa menampilkan harga per jamnya. */
export function startingPrice(v: { rental_mode: string; price_weekday: number | null; price_hourly: number | null }, want?: "nightly" | "hourly") {
  if (v.rental_mode === "hourly" || (want === "hourly" && v.rental_mode === "both")) return { amount: v.price_hourly, unit: "jam" };
  return { amount: v.price_weekday, unit: "malam" };
}
