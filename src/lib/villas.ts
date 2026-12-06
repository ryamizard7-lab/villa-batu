import "server-only";
import { publicClient } from "./supabase/public";
import type { BookedSlot, Facility, PublicVilla, SpecialPrice, VillaPhoto } from "./types";
import { addDays, daysAgo, todayWIB } from "./format";
export type NearbyRow = { id: string; category: string; name: string; distance_m: number };

export type VillaFilters = {
  area?: string;
  min?: number;
  max?: number;
  guests?: number;
  checkIn?: string;
  checkOut?: string;
  facilities?: string[];
  sort?: "rekomendasi" | "termurah" | "kapasitas" | "rating";
};

const ISO = /^\d{4}-\d{2}-\d{2}$/;

export function parseFilters(sp: Record<string, string | string[] | undefined>): VillaFilters {
  const s = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);
  const n = (k: string) => {
    const v = Number(s(k));
    return Number.isFinite(v) && v > 0 ? v : undefined;
  };
  const checkIn = s("checkin");
  const checkOut = s("checkout");
  const sort = s("urut");
  return {
    area: ["batu", "bumiaji", "junrejo"].includes(s("area") ?? "") ? s("area") : undefined,
    min: n("min"),
    max: n("max"),
    guests: n("tamu"),
    checkIn: checkIn && ISO.test(checkIn) ? checkIn : undefined,
    checkOut: checkOut && ISO.test(checkOut) ? checkOut : undefined,
    facilities: s("fasilitas")?.split(",").filter(Boolean),
    sort: (["rekomendasi", "termurah", "kapasitas", "rating"] as const).find((x) => x === sort),
  };
}

/** Acak harian yang stabil supaya urutan tidak berubah tiap muat ulang. */
function dailyShuffleKey(id: string) {
  const seed = todayWIB() + id;
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return h >>> 0;
}

export async function listVillas(f: VillaFilters = {}) {
  const sb = publicClient();
  let q = sb.rpc("public_villas").select("*");
  if (f.area) q = q.eq("area", f.area);
  if (f.guests) q = q.gte("capacity", f.guests);
  const { data, error } = await q;
  if (error) throw error;
  let villas = (data ?? []) as unknown as PublicVilla[];

  const price = (v: PublicVilla) => (v.rental_mode === "hourly" ? v.price_hourly : v.price_weekday) ?? 0;
  if (f.min) villas = villas.filter((v) => price(v) >= f.min!);
  if (f.max) villas = villas.filter((v) => price(v) <= f.max!);

  if (f.facilities?.length) {
    const { data: vf } = await sb
      .from("villa_facilities")
      .select("villa_id, facilities!inner(slug)")
      .in("facilities.slug", f.facilities);
    const counts = new Map<string, number>();
    (vf ?? []).forEach((r) => counts.set(r.villa_id, (counts.get(r.villa_id) ?? 0) + 1));
    villas = villas.filter((v) => (counts.get(v.id) ?? 0) >= f.facilities!.length);
  }

  if (f.checkIn) {
    const checkOut = f.checkOut && f.checkOut > f.checkIn ? f.checkOut : addDays(f.checkIn, 1);
    const { data: taken } = await sb.rpc("public_availability", {
      p_from: f.checkIn,
      p_to: addDays(checkOut, -1),
    });
    const blocked = new Set(
      ((taken ?? []) as (BookedSlot & { villa_id: string })[])
        .filter((t) => t.start_time === null)
        .map((t) => t.villa_id),
    );
    // Kalender basi > 30 hari tidak ikut filter tanggal (FR-19).
    villas = villas.filter((v) => !blocked.has(v.id) && (daysAgo(v.calendar_confirmed_at) ?? 999) <= 30);
  }

  const stale = (v: PublicVilla) => ((daysAgo(v.calendar_confirmed_at) ?? 999) > 14 ? 1 : 0);
  switch (f.sort) {
    case "termurah":
      villas.sort((a, b) => price(a) - price(b));
      break;
    case "kapasitas":
      villas.sort((a, b) => b.capacity - a.capacity);
      break;
    case "rating":
      villas.sort((a, b) => (b.rating_avg ?? 0) - (a.rating_avg ?? 0) || b.rating_count - a.rating_count);
      break;
    default:
      // Rekomendasi: prioritas paket → kalender segar → acak harian (PRD bagian 8).
      villas.sort(
        (a, b) =>
          stale(a) - stale(b) ||
          b.display_priority - a.display_priority ||
          dailyShuffleKey(a.id) - dailyShuffleKey(b.id),
      );
  }
  return villas;
}

export async function getVillaBySlug(slug: string) {
  const sb = publicClient();
  const { data } = await sb.rpc("public_villas").select("*").eq("slug", slug);
  const villa = (data as unknown as PublicVilla[] | null)?.[0];
  if (!villa) return null;

  const today = todayWIB();
  const [photos, facilities, specials, booked, nearby] = await Promise.all([
    sb.from("villa_photos").select("id, storage_path, alt_text, is_cover").eq("villa_id", villa.id)
      .order("is_cover", { ascending: false }).order("sort_order"),
    sb.from("villa_facilities").select("facilities(id, slug, name, icon, sort_order)").eq("villa_id", villa.id),
    sb.from("special_prices").select("start_date, end_date, price_nightly, price_hourly, label")
      .eq("villa_id", villa.id).gte("end_date", today),
    sb.rpc("public_availability", { p_from: today, p_to: addDays(today, 190) }).eq("villa_id", villa.id),
    sb.from("villa_nearby_places").select("id, category, name, distance_m").eq("villa_id", villa.id).order("distance_m"),
  ]);

  return {
    villa,
    photos: (photos.data ?? []) as VillaPhoto[],
    facilities: ((facilities.data ?? []) as unknown as { facilities: Facility & { sort_order: number } }[])
      .map((r) => r.facilities)
      .filter(Boolean)
      .sort((a, b) => a.sort_order - b.sort_order),
    specials: (specials.data ?? []) as SpecialPrice[],
    nearby: (nearby.data ?? []) as NearbyRow[],
    booked: ((booked.data ?? []) as BookedSlot[]).map(({ date, start_time, end_time }) => ({ date, start_time, end_time })),
  };
}

export async function listFacilities() {
  const { data } = await publicClient().from("facilities").select("id, slug, name, icon").order("sort_order");
  return (data ?? []) as Facility[];
}
