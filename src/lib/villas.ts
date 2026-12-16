import "server-only";
import { publicClient } from "./supabase/public";
import type { BookedSlot, Facility, PublicVilla, SpecialPrice, VillaPhoto, VillaReview } from "./types";
import { kmToCenter, inCityCenter } from "./city-center";
import { addDays, areaLabel, daysAgo, isDate, startingPrice, todayWIB } from "./format";

export type NearbyRow = { id: string; category: string; name: string; distance_m: number };

export type VillaFilters = {
  area?: string;
  min?: number;
  max?: number;
  guests?: number;
  checkIn?: string;
  checkOut?: string;
  facilities?: string[];
  q?: string;
  bedrooms?: number;
  mode?: "nightly" | "hourly";
  center?: boolean;
  sort?: "rekomendasi" | "termurah" | "kapasitas" | "rating" | "pusat";
};

/** Id villa yang punya fasilitas tertentu (mis. kolam-renang), untuk section beranda. */
export async function villaIdsWithFacility(slug: string): Promise<Set<string>> {
  const { data } = await publicClient().from("villa_facilities").select("villa_id, facilities!inner(slug)").eq("facilities.slug", slug);
  return new Set((data ?? []).map((r) => r.villa_id as string));
}

export function parseFilters(sp: Record<string, string | string[] | undefined>): VillaFilters {
  const s = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);
  const n = (k: string) => {
    const v = Number(s(k));
    return Number.isFinite(v) && v > 0 ? v : undefined;
  };
  // Tanggal yang salah ketik atau sudah lewat diabaikan, bukan membuat halaman eror.
  const ci = s("checkin");
  const co = s("checkout");
  const checkIn = isDate(ci) && ci >= todayWIB() ? ci : undefined;
  const checkOut = checkIn && isDate(co) && co > checkIn ? co : undefined;
  const [lo, hi] = [n("min"), n("max")];
  const flip = lo != null && hi != null && lo > hi;
  const sort = s("urut");
  return {
    area: ["batu", "bumiaji", "junrejo"].includes(s("area") ?? "") ? s("area") : undefined,
    min: flip ? hi : lo,
    max: flip ? lo : hi,
    guests: n("tamu"),
    checkIn,
    checkOut,
    facilities: s("fasilitas")?.split(",").filter(Boolean),
    q: s("q")?.trim().slice(0, 100) || undefined,
    bedrooms: n("kamar"),
    mode: (["nightly", "hourly"] as const).find((x) => x === s("mode")),
    center: s("pusat") === "1" || undefined,
    sort: (["rekomendasi", "termurah", "kapasitas", "rating", "pusat"] as const).find((x) => x === sort),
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
  // "villa 20 orang" → kapasitas minimal 20.
  const people = f.q?.match(/(\d{1,3})\s*(orang|tamu|pax|org)/i);
  if (people && !f.guests) f = { ...f, guests: Number(people[1]) };
  let q = sb.rpc("public_villas").select("*");
  if (f.area) q = q.eq("area", f.area);
  if (f.guests) q = q.gte("capacity", f.guests);
  if (f.bedrooms) q = q.gte("bedrooms", f.bedrooms);
  if (f.mode === "nightly") q = q.in("rental_mode", ["nightly", "both"]);
  if (f.mode === "hourly") q = q.in("rental_mode", ["hourly", "both"]);
  const { data, error } = await q;
  if (error) throw error;
  let villas = (data ?? []) as unknown as PublicVilla[];

  const price = (v: PublicVilla) => startingPrice(v, f.mode).amount ?? 0;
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
    const rows = (taken ?? []) as (BookedSlot & { villa_id: string })[];
    const full = new Set(rows.filter((t) => t.start_time === null).map((t) => t.villa_id));
    const any = new Set(rows.map((t) => t.villa_id));
    // Menginap butuh sehari penuh, jadi hari yang sebagian jamnya terisi ikut dianggap penuh (sama dengan form booking).
    const blocked = { has: (id: string) => full.has(id) || (f.mode !== "hourly" && any.has(id) && byId.get(id)?.rental_mode !== "hourly") };
    const byId = new Map(villas.map((v) => [v.id, v]));
    // Kalender basi > 30 hari tidak ikut filter tanggal (FR-19).
    villas = villas.filter((v) => !blocked.has(v.id) && (daysAgo(v.calendar_confirmed_at) ?? 999) <= 30);
  }

  // Pencarian kata/kalimat: beri skor relevansi, buang yang tidak cocok.
  let score: Map<string, number> | null = null;
  if (f.q) {
    score = await relevance(sb, villas, f.q);
    villas = villas.filter((v) => (score!.get(v.id) ?? 0) > 0);
  }

  if (f.center) villas = villas.filter(inCityCenter);

  const stale = (v: PublicVilla) => ((daysAgo(v.calendar_confirmed_at) ?? 999) > 14 ? 1 : 0);
  switch (f.sort) {
    case "termurah":
      // Harga per jam tidak sebanding dengan per malam, jadi villa khusus per jam ditaruh di belakang.
      villas.sort((a, b) => Number(f.mode !== "hourly" && a.rental_mode === "hourly") - Number(f.mode !== "hourly" && b.rental_mode === "hourly") || price(a) - price(b));
      break;
    case "kapasitas":
      villas.sort((a, b) => b.capacity - a.capacity);
      break;
    case "pusat":
      villas.sort((a, b) => (kmToCenter(a) ?? 99) - (kmToCenter(b) ?? 99));
      break;
    case "rating":
      villas.sort((a, b) => (b.rating_avg ?? 0) - (a.rating_avg ?? 0) || b.rating_count - a.rating_count);
      break;
    default:
      if (score) {
        villas.sort((a, b) => score!.get(b.id)! - score!.get(a.id)! || stale(a) - stale(b));
        break;
      }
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
  const [photos, facilities, specials, booked, nearby, custom, reviews] = await Promise.all([
    sb.from("villa_photos").select("id, storage_path, alt_text, is_cover").eq("villa_id", villa.id)
      .order("is_cover", { ascending: false }).order("sort_order"),
    sb.from("villa_facilities").select("facilities(id, slug, name, icon, sort_order)").eq("villa_id", villa.id),
    sb.from("special_prices").select("start_date, end_date, price_nightly, price_hourly, label")
      .eq("villa_id", villa.id).gte("end_date", today),
    sb.rpc("public_availability", { p_from: today, p_to: addDays(today, 190) }).eq("villa_id", villa.id),
    sb.from("villa_nearby_places").select("id, category, name, distance_m").eq("villa_id", villa.id).order("distance_m"),
    sb.from("villa_custom_facilities").select("name").eq("villa_id", villa.id).order("sort_order"),
    sb.rpc("public_reviews", { p_villa: villa.id }),
  ]);

  return {
    villa,
    photos: (photos.data ?? []) as VillaPhoto[],
    facilities: ((facilities.data ?? []) as unknown as { facilities: Facility & { sort_order: number } }[])
      .map((r) => r.facilities)
      .filter(Boolean)
      .sort((a, b) => a.sort_order - b.sort_order),
    customFacilities: (custom.data ?? []).map((r) => r.name as string),
    specials: (specials.data ?? []) as SpecialPrice[],
    nearby: (nearby.data ?? []) as NearbyRow[],
    reviews: (reviews.data ?? []) as VillaReview[],
    booked: ((booked.data ?? []) as BookedSlot[]).map(({ date, start_time, end_time }) => ({ date, start_time, end_time })),
  };
}

export async function listFacilities() {
  const { data } = await publicClient().from("facilities").select("id, slug, name, icon").order("sort_order");
  return (data ?? []) as Facility[];
}

// ------------------------------------------------------------ Pencarian

const STOPWORDS = new Set(
  "villa vila di ke dan yang untuk dengan dekat ada buat cari mau sewa murah bagus yg the a in near kota batu malang jawa timur orang tamu pax".split(" "),
);

/** Sinonim sederhana supaya kata sehari-hari tetap ketemu. */
const SYNONYMS: Record<string, string[]> = {
  kolam: ["kolam renang", "pool"],
  renang: ["kolam renang", "pool"],
  pool: ["kolam renang"],
  wifi: ["wi-fi", "internet"],
  bbq: ["alat bbq", "barbeque", "bakar"],
  bakar: ["bbq"],
  karaoke: ["karaoke"],
  parkir: ["parkir"],
  bus: ["parkir bus", "elf"],
  elf: ["parkir bus"],
  rombongan: ["rombongan", "kapasitas besar"],
  keluarga: ["keluarga"],
  pemandangan: ["view", "pemandangan"],
  view: ["pemandangan", "view"],
  gunung: ["gunung", "view"],
  apel: ["apel", "kebun"],
  sejuk: ["sejuk", "dingin"],
  panas: ["air panas"],
  dapur: ["dapur"],
  jatim: ["jatim park", "jawa timur park"],
  alun: ["alun-alun"],
  museum: ["museum angkut", "museum"],
  selecta: ["selecta"],
  songgoriti: ["songgoriti"],
};

/** Kata cocok bila ada kata di teks yang sama persis, atau diawali token (untuk token ≥ 5 huruf). Frasa: cocok substring. */
function hasTerm(hay: string, term: string) {
  if (term.includes(" ")) return hay.includes(term);
  return hay.split(" ").some((w) => w === term || (term.length >= 5 && w.startsWith(term)));
}

function norm(s: string) {
  return s.toLowerCase().normalize("NFKD").replace(/[^\p{L}\p{N}\s-]/gu, " ").replace(/\s+/g, " ").trim();
}

async function relevance(sb: ReturnType<typeof publicClient>, villas: PublicVilla[], raw: string) {
  const text = norm(raw);
  const tokens = text.split(" ").filter((t) => t.length > 1 && !STOPWORDS.has(t) && !/^\d+$/.test(t));
  const out = new Map<string, number>();
  const ids = villas.map((v) => v.id);
  if (!ids.length) return out;

  // Kalimat yang hanya berisi kata umum ("villa di batu") tetap menampilkan semua.
  if (!tokens.length) {
    ids.forEach((id) => out.set(id, 1));
    return out;
  }

  const [{ data: vf }, { data: nb }, { data: cf }] = await Promise.all([
    sb.from("villa_facilities").select("villa_id, facilities(name)").in("villa_id", ids),
    sb.from("villa_nearby_places").select("villa_id, name, distance_m").in("villa_id", ids).lte("distance_m", 5000),
    sb.from("villa_custom_facilities").select("villa_id, name").in("villa_id", ids),
  ]);
  const fac = new Map<string, string>();
  for (const r of (vf ?? []) as unknown as { villa_id: string; facilities: { name: string } | null }[]) {
    fac.set(r.villa_id, `${fac.get(r.villa_id) ?? ""} ${norm(r.facilities?.name ?? "")}`);
  }
  for (const r of cf ?? []) fac.set(r.villa_id, `${fac.get(r.villa_id) ?? ""} ${norm(r.name)}`);
  const near = new Map<string, string>();
  for (const r of nb ?? []) near.set(r.villa_id, `${near.get(r.villa_id) ?? ""} ${norm(r.name)}`);

  for (const v of villas) {
    const fields: [string, number][] = [
      [norm(v.name), 6],
      [norm(`${v.village ?? ""} ${areaLabel(v.area)}`), 5],
      [fac.get(v.id) ?? "", 4],
      [near.get(v.id) ?? "", 2],
      [norm(`${v.description ?? ""} ${v.rules ?? ""}`), 1],
    ];
    let total = 0;
    let matched = 0;
    for (const t of tokens) {
      const variants = [t, ...(SYNONYMS[t] ?? [])];
      let best = 0;
      for (const [hay, w] of fields) {
        if (!hay) continue;
        for (const variant of variants) {
          // Nama villa: potongan awal kata (min. 3 huruf) sudah cocok, mis. "kab" → "Kabut".
          const hit = hasTerm(hay, variant) || (w === 6 && variant.length >= 3 && hay.split(" ").some((x) => x.startsWith(variant)));
          if (hit) best = Math.max(best, w * (variant === t ? 1 : 0.8));
        }
      }
      if (best > 0) matched++;
      total += best;
    }
    // Wajib cocok minimal separuh kata penting; frasa utuh di nama dapat bonus.
    if (matched >= Math.ceil(tokens.length / 2)) {
      if (norm(v.name).includes(tokens.join(" "))) total += 10;
      if (/rombongan|besar/.test(text) && v.capacity >= 20) total += 3;
      out.set(v.id, total + matched * 2);
    } else out.set(v.id, 0);
  }
  return out;
}
